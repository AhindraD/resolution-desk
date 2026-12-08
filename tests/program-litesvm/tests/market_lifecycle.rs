use litesvm::LiteSVM;
use sha2::{Digest, Sha256};
use solana_account::Account;
use solana_address::{address, Address};
use solana_clock::Clock;
use solana_instruction::{AccountMeta, Instruction};
use solana_keypair::Keypair;
use solana_loader_v3_interface::{
    get_program_data_address, state::UpgradeableLoaderState,
};
use solana_message::Message;
use solana_native_token::LAMPORTS_PER_SOL;
use solana_sdk_ids::{bpf_loader_upgradeable, system_program};
use solana_signer::Signer;
use solana_transaction::Transaction;
use wincode::{Deserialize, Serialize};

const PROGRAM_ID: Address = address!("AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp");

fn program_bytes() -> Vec<u8> {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/deploy/resolution_desk.so"
    );
    std::fs::read(path).unwrap_or_else(|err| {
        panic!("missing {path}: {err}. Run `anchor build` from the repo root first.")
    })
}

fn ix_discriminator(name: &str) -> [u8; 8] {
    let mut hasher = Sha256::new();
    hasher.update(format!("global:{name}"));
    let digest = hasher.finalize();
    let mut out = [0u8; 8];
    out.copy_from_slice(&digest[..8]);
    out
}

fn encode_create_market(
    market_id: u64,
    rule_hash: [u8; 32],
    start_slot: u64,
    end_slot: u64,
    captured_deploy_slot: u64,
) -> Vec<u8> {
    let mut data = ix_discriminator("create_market").to_vec();
    data.extend_from_slice(&market_id.to_le_bytes());
    data.extend_from_slice(&rule_hash);
    data.extend_from_slice(&start_slot.to_le_bytes());
    data.extend_from_slice(&end_slot.to_le_bytes());
    data.extend_from_slice(&captured_deploy_slot.to_le_bytes());
    data
}

fn encode_settle(outcome_yes: bool, receipt_hash: [u8; 32]) -> Vec<u8> {
    let mut data = ix_discriminator("settle").to_vec();
    data.push(if outcome_yes { 0 } else { 1 });
    data.extend_from_slice(&receipt_hash);
    data
}

fn market_pda(operator: &Address, market_id: u64) -> Address {
    Address::find_program_address(
        &[b"market", operator.as_ref(), &market_id.to_le_bytes()],
        &PROGRAM_ID,
    )
    .0
}

fn set_programdata_slot(svm: &mut LiteSVM, program_id: Address, slot: u64) {
    let programdata_address = get_program_data_address(&program_id);
    let mut programdata_account = svm.get_account(&programdata_address).unwrap();
    let metadata_len = UpgradeableLoaderState::size_of_programdata_metadata();
    let metadata =
        UpgradeableLoaderState::deserialize(&programdata_account.data[..metadata_len]).unwrap();
    let authority = match metadata {
        UpgradeableLoaderState::ProgramData {
            upgrade_authority_address,
            ..
        } => upgrade_authority_address,
        other => panic!("expected ProgramData, got {other:?}"),
    };
    let mut data = UpgradeableLoaderState::serialize(&UpgradeableLoaderState::ProgramData {
        slot,
        upgrade_authority_address: authority,
    })
    .unwrap();
    data.extend_from_slice(&programdata_account.data[metadata_len..]);
    programdata_account.data = data;
    svm.set_account(programdata_address, programdata_account)
        .unwrap();
}

struct TestEnv {
    svm: LiteSVM,
    operator: Keypair,
    resolver: Keypair,
    target_program: Address,
    target_programdata: Address,
}

fn setup_env() -> TestEnv {
    let mut svm = LiteSVM::new();
    let operator = Keypair::new();
    let resolver = Keypair::new();
    let target = Keypair::new();
    svm.airdrop(&operator.pubkey(), 10 * LAMPORTS_PER_SOL)
        .unwrap();
    svm.airdrop(&resolver.pubkey(), LAMPORTS_PER_SOL).unwrap();

    let bytes = program_bytes();
    svm.add_program(PROGRAM_ID, &bytes).unwrap();
    svm.add_program(target.pubkey(), &bytes).unwrap();
    set_programdata_slot(&mut svm, target.pubkey(), 50);

    let target_program = target.pubkey();
    let target_programdata = get_program_data_address(&target_program);
    TestEnv {
        svm,
        operator,
        resolver,
        target_program,
        target_programdata,
    }
}

fn send_create_market(
    env: &mut TestEnv,
    market_id: u64,
    start_slot: u64,
    end_slot: u64,
    captured_deploy_slot: u64,
    programdata_override: Option<Address>,
) -> Result<(), String> {
    let market = market_pda(&env.operator.pubkey(), market_id);
    let programdata = programdata_override.unwrap_or(env.target_programdata);
    let ix = Instruction {
        program_id: PROGRAM_ID,
        accounts: vec![
            AccountMeta::new(env.operator.pubkey(), true),
            AccountMeta::new_readonly(env.resolver.pubkey(), false),
            AccountMeta::new(market, false),
            AccountMeta::new_readonly(env.target_program, false),
            AccountMeta::new_readonly(programdata, false),
            AccountMeta::new_readonly(system_program::id(), false),
        ],
        data: encode_create_market(
            market_id,
            [7u8; 32],
            start_slot,
            end_slot,
            captured_deploy_slot,
        ),
    };
    let payer = env.operator.pubkey();
    let tx = Transaction::new(
        &[&env.operator],
        Message::new_with_blockhash(&[ix], Some(&payer), &env.svm.latest_blockhash()),
        env.svm.latest_blockhash(),
    );
    env.svm
        .send_transaction(tx)
        .map(|_| ())
        .map_err(|err| format!("{err:?}"))
}

fn send_settle_with(
    svm: &mut LiteSVM,
    signer: &Keypair,
    market: Address,
    outcome_yes: bool,
) -> Result<(), String> {
    let ix = Instruction {
        program_id: PROGRAM_ID,
        accounts: vec![
            AccountMeta::new_readonly(signer.pubkey(), true),
            AccountMeta::new(market, false),
        ],
        data: encode_settle(outcome_yes, [9u8; 32]),
    };
    let payer = signer.pubkey();
    let tx = Transaction::new(
        &[signer],
        Message::new_with_blockhash(&[ix], Some(&payer), &svm.latest_blockhash()),
        svm.latest_blockhash(),
    );
    svm.send_transaction(tx)
        .map(|_| ())
        .map_err(|err| format!("{err:?}"))
}

#[test]
fn create_market_before_window_succeeds() {
    let mut env = setup_env();
    env.svm.warp_to_slot(100);

    send_create_market(&mut env, 1, 200, 300, 50, None).expect("create_market should succeed");

    let market = market_pda(&env.operator.pubkey(), 1);
    let account = env.svm.get_account(&market).expect("market account");
    assert_eq!(account.owner, PROGRAM_ID);
    assert!(account.data.len() > 8);
}

#[test]
fn create_market_rejects_bad_target_linkage() {
    let mut env = setup_env();
    env.svm.warp_to_slot(100);

    let bogus = Address::new_unique();
    env.svm
        .set_account(
            bogus,
            Account {
                lamports: env.svm.minimum_balance_for_rent_exemption(45),
                data: {
                    let mut data = UpgradeableLoaderState::serialize(
                        &UpgradeableLoaderState::ProgramData {
                            slot: 50,
                            upgrade_authority_address: None,
                        },
                    )
                    .unwrap();
                    data.resize(45, 0);
                    data
                },
                owner: bpf_loader_upgradeable::id(),
                executable: false,
                rent_epoch: 0,
            },
        )
        .unwrap();

    let err = send_create_market(&mut env, 2, 200, 300, 50, Some(bogus))
        .expect_err("bad linkage must fail");
    assert!(
        err.contains("BadTargetLinkage")
            || err.contains("custom program error")
            || err.contains("6001"),
        "unexpected error: {err}"
    );
}

#[test]
fn create_market_rejects_mismatched_captured_deploy_slot() {
    let mut env = setup_env();
    env.svm.warp_to_slot(100);
    let market = market_pda(&env.operator.pubkey(), 8);
    let err = send_create_market(&mut env, 8, 200, 300, 49, None)
        .expect_err("ProgramData deploy slot must match");
    assert!(err.contains("BadTargetLinkage") || err.contains("6001"), "{err}");
    assert!(env.svm.get_account(&market).is_none());
}

#[test]
fn create_market_rejects_invalid_window() {
    let mut env = setup_env();
    env.svm.warp_to_slot(250);

    let err = send_create_market(&mut env, 3, 200, 300, 50, None)
        .expect_err("invalid window must fail");
    assert!(
        err.contains("InvalidWindow")
            || err.contains("custom program error")
            || err.contains("6000"),
        "unexpected error: {err}"
    );
}

#[test]
fn settle_happy_path_and_duplicate_rejected() {
    let mut env = setup_env();
    env.svm.warp_to_slot(100);
    send_create_market(&mut env, 4, 200, 300, 50, None).unwrap();

    let market = market_pda(&env.operator.pubkey(), 4);

    let early =
        send_settle_with(&mut env.svm, &env.resolver, market, true).expect_err("early settle");
    assert!(
        early.contains("EarlySettlement")
            || early.contains("custom program error")
            || early.contains("6002"),
        "unexpected early settle error: {early}"
    );

    env.svm.warp_to_slot(301);
    env.svm.expire_blockhash();
    send_settle_with(&mut env.svm, &env.resolver, market, true)
        .expect("settle after cutoff");

    env.svm.expire_blockhash();
    let again = send_settle_with(&mut env.svm, &env.resolver, market, false)
        .expect_err("duplicate settle");
    assert!(
        again.contains("AlreadySettled")
            || again.contains("custom program error")
            || again.contains("6003"),
        "unexpected duplicate settle error: {again}"
    );
}

#[test]
fn settle_rejects_unauthorized_resolver() {
    let mut env = setup_env();
    env.svm.warp_to_slot(100);
    send_create_market(&mut env, 5, 200, 300, 50, None).unwrap();

    let impostor = Keypair::new();
    env.svm.airdrop(&impostor.pubkey(), LAMPORTS_PER_SOL).unwrap();
    env.svm.warp_to_slot(301);
    env.svm.expire_blockhash();

    let market = market_pda(&env.operator.pubkey(), 5);
    let err =
        send_settle_with(&mut env.svm, &impostor, market, false).expect_err("unauthorized");
    assert!(
        err.contains("UnauthorizedResolver")
            || err.contains("custom program error")
            || err.contains("6004")
            || err.contains("Constraint"),
        "unexpected unauthorized error: {err}"
    );
}

#[test]
fn duplicate_create_market_pda_rejected() {
    let mut env = setup_env();
    env.svm.warp_to_slot(100);
    send_create_market(&mut env, 6, 200, 300, 50, None).unwrap();

    env.svm.expire_blockhash();
    let err = send_create_market(&mut env, 6, 200, 300, 50, None).expect_err("duplicate PDA");
    assert!(
        err.contains("already in use")
            || err.contains("AccountAlreadyInitialized")
            || err.contains("custom program error")
            || err.contains("already been processed")
            || err.to_lowercase().contains("exist"),
        "unexpected duplicate create error: {err}"
    );
}

#[test]
fn clock_sysvar_is_observable_after_warp() {
    let mut svm = LiteSVM::new();
    let before = svm.get_sysvar::<Clock>().slot;
    svm.warp_to_slot(before + 42);
    assert_eq!(svm.get_sysvar::<Clock>().slot, before + 42);
}

/// DEMO-01-shaped lifecycle: create before S, simulate an in-window deploy slot
/// update on ProgramData, then settle after C. Full Loader Upgrade ix against a
/// disposable validator remains gated by SBPF toolchain pairing.
#[test]
fn in_window_programdata_slot_then_settle() {
    let mut env = setup_env();
    env.svm.warp_to_slot(100);
    send_create_market(&mut env, 7, 200, 300, 50, None).expect("create");

    env.svm.warp_to_slot(250);
    set_programdata_slot(&mut env.svm, env.target_program, 250);

    let programdata = env
        .svm
        .get_account(&env.target_programdata)
        .expect("programdata");
    let metadata_len = UpgradeableLoaderState::size_of_programdata_metadata();
    let metadata =
        UpgradeableLoaderState::deserialize(&programdata.data[..metadata_len]).unwrap();
    match metadata {
        UpgradeableLoaderState::ProgramData { slot, .. } => assert_eq!(slot, 250),
        other => panic!("expected ProgramData, got {other:?}"),
    }

    env.svm.warp_to_slot(301);
    env.svm.expire_blockhash();
    let market = market_pda(&env.operator.pubkey(), 7);
    send_settle_with(&mut env.svm, &env.resolver, market, true).expect("settle");
}

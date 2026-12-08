use anchor_lang::prelude::*;
use anchor_lang::solana_program::bpf_loader_upgradeable;

declare_id!("AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp");

pub const MARKET_SEED: &[u8] = b"market";
pub const RULE_HASH_LEN: usize = 32;
pub const RECEIPT_HASH_LEN: usize = 32;

#[program]
pub mod resolution_desk {
    use super::*;

    pub fn create_market(
        ctx: Context<CreateMarket>,
        market_id: u64,
        rule_hash: [u8; RULE_HASH_LEN],
        start_slot: u64,
        end_slot: u64,
        captured_deploy_slot: u64,
    ) -> Result<()> {
        let clock = Clock::get()?;
        let creation_slot = clock.slot;

        require!(
            captured_deploy_slot <= creation_slot,
            ResolutionDeskError::InvalidWindow
        );
        require!(
            creation_slot < start_slot,
            ResolutionDeskError::InvalidWindow
        );
        require!(start_slot < end_slot, ResolutionDeskError::InvalidWindow);

        let program_data_key = parse_programdata_address(&ctx.accounts.target_program)?;
        require_keys_eq!(
            program_data_key,
            ctx.accounts.target_programdata.key(),
            ResolutionDeskError::BadTargetLinkage
        );
        require!(
            ctx.accounts.target_program.executable,
            ResolutionDeskError::BadTargetLinkage
        );

        let market = &mut ctx.accounts.market;
        let programdata = &ctx.accounts.target_programdata;
        require_keys_eq!(
            *programdata.owner,
            bpf_loader_upgradeable::id(),
            ResolutionDeskError::BadTargetLinkage
        );
        let data = programdata.try_borrow_data()?;
        require!(
            !programdata.executable && data.len() >= 45 && data[..4] == 3u32.to_le_bytes(),
            ResolutionDeskError::BadTargetLinkage
        );
        let deploy_slot = u64::from_le_bytes(data[4..12].try_into().unwrap());
        require!(
            deploy_slot == captured_deploy_slot,
            ResolutionDeskError::BadTargetLinkage
        );

        market.version = 1;
        market.bump = ctx.bumps.market;
        market.market_id = market_id;
        market.operator = ctx.accounts.operator.key();
        market.resolver = ctx.accounts.resolver.key();
        market.rule_hash = rule_hash;
        market.target_program = ctx.accounts.target_program.key();
        market.target_programdata = ctx.accounts.target_programdata.key();
        market.captured_deploy_slot = captured_deploy_slot;
        market.start_slot = start_slot;
        market.end_slot = end_slot;
        market.creation_slot = creation_slot;
        market.settlement = SettlementState::Open;

        Ok(())
    }

    pub fn settle(
        ctx: Context<Settle>,
        outcome: SettlementOutcome,
        receipt_hash: [u8; RECEIPT_HASH_LEN],
    ) -> Result<()> {
        let clock = Clock::get()?;
        let market = &mut ctx.accounts.market;

        require!(
            clock.slot > market.end_slot,
            ResolutionDeskError::EarlySettlement
        );
        require!(
            matches!(market.settlement, SettlementState::Open),
            ResolutionDeskError::AlreadySettled
        );
        require_keys_eq!(
            ctx.accounts.resolver.key(),
            market.resolver,
            ResolutionDeskError::UnauthorizedResolver
        );

        let settlement_slot = clock.slot;
        market.settlement = SettlementState::Settled {
            outcome,
            receipt_hash,
            settlement_slot,
        };

        emit!(MarketSettled {
            market: market.key(),
            outcome,
            receipt_hash,
            slot: settlement_slot,
        });

        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum SettlementOutcome {
    Yes,
    No,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum SettlementState {
    Open,
    Settled {
        outcome: SettlementOutcome,
        receipt_hash: [u8; RECEIPT_HASH_LEN],
        settlement_slot: u64,
    },
}

#[account]
#[derive(InitSpace)]
pub struct Market {
    pub version: u8,
    pub bump: u8,
    pub market_id: u64,
    pub operator: Pubkey,
    pub resolver: Pubkey,
    pub rule_hash: [u8; RULE_HASH_LEN],
    pub target_program: Pubkey,
    pub target_programdata: Pubkey,
    pub captured_deploy_slot: u64,
    pub start_slot: u64,
    pub end_slot: u64,
    pub creation_slot: u64,
    pub settlement: SettlementState,
}

#[event]
pub struct MarketSettled {
    pub market: Pubkey,
    pub outcome: SettlementOutcome,
    pub receipt_hash: [u8; RECEIPT_HASH_LEN],
    pub slot: u64,
}

#[derive(Accounts)]
#[instruction(market_id: u64)]
pub struct CreateMarket<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    /// CHECK: stored as designated resolver pubkey; no signature required at create.
    pub resolver: UncheckedAccount<'info>,
    #[account(
        init,
        payer = operator,
        space = 8 + Market::INIT_SPACE,
        seeds = [MARKET_SEED, operator.key().as_ref(), &market_id.to_le_bytes()],
        bump
    )]
    pub market: Account<'info, Market>,
    /// CHECK: Loader-v3 Program account validated in instruction body.
    pub target_program: UncheckedAccount<'info>,
    /// CHECK: Loader-v3 ProgramData account validated against Program link.
    pub target_programdata: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    pub resolver: Signer<'info>,
    #[account(
        mut,
        seeds = [MARKET_SEED, market.operator.as_ref(), &market.market_id.to_le_bytes()],
        bump = market.bump
    )]
    pub market: Account<'info, Market>,
}

#[error_code]
pub enum ResolutionDeskError {
    #[msg("Market window or captured deploy slot is invalid")]
    InvalidWindow,
    #[msg("Target program/programdata linkage is invalid")]
    BadTargetLinkage,
    #[msg("Settlement requested before cutoff")]
    EarlySettlement,
    #[msg("Market already settled")]
    AlreadySettled,
    #[msg("Signer is not the designated resolver")]
    UnauthorizedResolver,
}

fn parse_programdata_address(program_account: &AccountInfo) -> Result<Pubkey> {
    require_keys_eq!(
        *program_account.owner,
        bpf_loader_upgradeable::id(),
        ResolutionDeskError::BadTargetLinkage
    );

    let data = program_account.try_borrow_data()?;
    require!(data.len() >= 36, ResolutionDeskError::BadTargetLinkage);

    // UpgradeableLoaderState::Program = 2 (u32 LE) + programdata pubkey
    let tag = u32::from_le_bytes(data[0..4].try_into().unwrap());
    require!(tag == 2, ResolutionDeskError::BadTargetLinkage);

    Ok(Pubkey::new_from_array(data[4..36].try_into().unwrap()))
}

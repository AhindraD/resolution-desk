export const VERIFIER_VERSION = "1.0.0" as const;

export {
  decodeBase58,
  encodeBase58,
  isBase58Charset,
  isSolanaAddress,
} from "./encoding/base58.js";
export { bytesToHex, hexToBytes, isSha256Hex } from "./encoding/hex.js";
export {
  isCanonicalU64String,
  parseU64String,
  u64ToCanonicalString,
} from "./encoding/u64.js";
export {
  RECEIPT_HASH_DOMAIN,
  RULE_HASH_DOMAIN,
  canonicalJson,
  domainSeparatedBytes,
  hashDomainSeparated,
  hashReceiptCore,
  hashRule,
  sha256Hex,
} from "./hash/canonical.js";
export {
  checkIdSchema,
  checkResultSchema,
  checkStatusSchema,
  coverageGapSchema,
  evidenceReferenceSchema,
  evidenceVerdictSchema,
  parseReceiptCoreV1,
  parseReceiptEnvelopeV1,
  receiptCoreV1Schema,
  receiptEnvelopeV1Schema,
  settlementComparisonSchema,
  settlementObservationSchema,
  type ReceiptCoreV1,
  type ReceiptEnvelopeV1,
} from "./schemas/receipt.js";
export {
  parseRuleV1,
  ruleV1Schema,
  safeParseRuleV1,
  type RuleV1,
} from "./schemas/rule.js";
export {
  clusterSchema,
  sha256HexSchema,
  solanaAddressSchema,
  u64StringKeepSchema,
  u64StringSchema,
} from "./schemas/primitives.js";
export { describeWindowPolicy, isQualifyingUpgradeSlot } from "./window.js";
export {
  BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
  LoaderV3ParseError,
  UPGRADEABLE_STATE,
  encodeProgramAccount,
  encodeProgramDataAccount,
  isLoaderV3Owner,
  linkProgramToProgramData,
  parseProgramAccount,
  parseProgramDataAccount,
  type LinkedLoaderV3Target,
  type LoaderV3ParseErrorCode,
  type ParsedProgramAccount,
  type ParsedProgramDataAccount,
} from "./loader/v3.js";
export {
  UPGRADEABLE_LOADER_IX,
  base64ToBytes,
  bytesToBase64,
  decodeUpgradeableLoaderInstruction,
  encodeLoaderInstructionTag,
  matchQualifyingUpgrade,
  type DecodedLoaderInstruction,
  type NormalizedInstruction,
  type QualifyingUpgradeMatch,
  type UpgradeableLoaderIxName,
} from "./loader/upgrade_ix.js";
export {
  parseGetAccountInfoResult,
  parseGetGenesisHashResult,
  parseGetSignaturesForAddressResult,
  parseGetSlotResult,
  parseGetTransactionResult,
  unwrapJsonRpcResult,
} from "./rpc/parse.js";
export {
  RpcReaderError,
  type Commitment,
  type RpcAccountData,
  type RpcAccountInfo,
  type RpcFailureKind,
  type RpcSignatureInfo,
  type RpcTransaction,
  type RpcTransactionInstruction,
  type RpcTransactionMeta,
  type SolanaRpcReader,
} from "./rpc/types.js";
export {
  evaluateProgramUpgradeEvidence,
  type CoverageEvidence,
  type CoverageGap,
  type EvaluateEvidenceInput,
  type EvaluateEvidenceResult,
  type EvidenceCheck,
  type EvidenceCheckStatus,
  type EvidenceReference,
  type EvidenceVerdict,
  type QualifyingUpgradeEvidence,
  type TargetStateEvidence,
} from "./evidence/evaluate.js";
export {
  scanTransactionForUpgrades,
  type ScannedUpgrade,
} from "./evidence/scan_transaction.js";
export {
  DEFAULT_COLLECT_CONFIG,
  collectAndEvaluateProgramUpgrade,
  type CollectAndEvaluateInput,
  type CollectAndEvaluateResult,
  type CollectConfig,
} from "./evidence/collect.js";

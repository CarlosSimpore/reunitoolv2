export class OfficialReportLockedError extends Error {
  readonly code = 'OFFICIAL_REPORT_LOCKED';
  constructor() {
    super('Le compte rendu validé est verrouillé et ne peut plus être modifié.');
    this.name = 'OfficialReportLockedError';
  }
}

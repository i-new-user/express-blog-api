/** Database-agnostic user shape returned by the raw SQL repositories. */
export type EmailConfirmation = {
  confirmationCode: string;
  expirationDate: Date;
  isConfirmed: boolean;
  recoveryCode: string | null;
  recoveryCodeExpirationDate: Date | null;
};

export type User = {
  _id: string;
  login: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  emailConfirmation: EmailConfirmation;
};

// The only door to the API for screens and the frame.

export { deleteAccount, getMe, openBillingPortal, savePenName, startCheckout, useAccount } from "./account";
export type { Account } from "./account";
export {
  continueWithGoogle,
  logIn,
  logOut,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  signUp,
  useGoogleSignIn,
  useSession,
} from "./auth";
export type { Session } from "./auth";
export { ApiError, describeProblem } from "./request";
export {
  copySharedTemplate,
  endShareLink,
  getPublishedPart,
  getSharedPage,
  listShareLinks,
  publishStory,
  setHeadings,
  shareTemplate,
  useShareLinks,
} from "./sharing";
export type { ShareLinks } from "./sharing";
export {
  createTree,
  deleteTree,
  editorPath,
  getTree,
  listPathOf,
  listTemplateBranches,
  listTrees,
  sendEdit,
  sendTemplateAdd,
} from "./trees";
export type { ListName } from "./trees";

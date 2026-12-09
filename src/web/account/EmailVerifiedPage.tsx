import { WRITER_LANDING_PATH } from "../../core/site/index";
import { useSession } from "../api-client/index";
import { Frame } from "../frame/index";

// Better Auth adds ?error= when the link is used up or expired.
const linkFailed = (): boolean => new URLSearchParams(window.location.search).get("error") !== null;

const Outcome = ({ email }: { readonly email: string | undefined }) => {
  if (linkFailed()) {
    return (
      <>
        <p className="page-meta" role="alert">
          This verification link has expired. Log in and we&apos;ll send a new one.
        </p>
        <a className="link" href="/login">
          Log in
        </a>
      </>
    );
  }
  return (
    <>
      <p className="page-meta">{email === undefined ? "Your email is verified." : `Your email ${email} is verified.`}</p>
      <a className="link" href={email === undefined ? "/login" : WRITER_LANDING_PATH}>
        {email === undefined ? "Log in" : "Go to Stories"}
      </a>
    </>
  );
};

/** Where a verification link lands: verified, or expired. */
export const EmailVerifiedPage = () => {
  const session = useSession();
  return (
    <Frame session={session}>
      <main className="page-form container">
        <h1 className="page-title">Email verification</h1>
        {session.status === "loading" ? null : (
          <Outcome email={session.status === "signed-in" ? session.email : undefined} />
        )}
      </main>
    </Frame>
  );
};

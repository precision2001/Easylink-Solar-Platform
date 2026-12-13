import { AssumeRoleCommand, STSClient } from "@aws-sdk/client-sts";

/**
 * A one-time Amazon Connect sign-in link for a Connect username, through the
 * ConnectAgentFederation role (the easylink-sso instance uses SAML identity,
 * so the role session name is the Connect username). No Connect password.
 */
const REGION = process.env.CONNECT_REGION || "ap-southeast-2";
const ROLE_ARN = process.env.CONNECT_FEDERATION_ROLE_ARN || "arn:aws:iam::193801312483:role/ConnectAgentFederation";
const INSTANCE_ID = process.env.CONNECT_SSO_INSTANCE_ID || "b2647c8a-ce1c-45d7-9c24-3f6e983c4fad";
const SESSION_SECONDS = 12 * 60 * 60;

export async function connectSignInUrl(username: string, destination: string): Promise<string> {
  const sts = new STSClient({ region: REGION });
  const { Credentials: c } = await sts.send(new AssumeRoleCommand({ RoleArn: ROLE_ARN, RoleSessionName: username, DurationSeconds: 3600 }));
  if (!c?.AccessKeyId || !c.SecretAccessKey || !c.SessionToken) throw new Error("no credentials");
  const session = encodeURIComponent(JSON.stringify({ sessionId: c.AccessKeyId, sessionKey: c.SecretAccessKey, sessionToken: c.SessionToken }));
  let token = (await (await fetch(`https://signin.aws.amazon.com/federation?Action=getSigninToken&SessionDuration=${SESSION_SECONDS}&Session=${session}`, { cache: "no-store" })).json().catch(() => null)) as { SigninToken?: string } | null;
  if (!token?.SigninToken) {
    token = (await (await fetch(`https://signin.aws.amazon.com/federation?Action=getSigninToken&Session=${session}`, { cache: "no-store" })).json().catch(() => null)) as { SigninToken?: string } | null;
  }
  if (!token?.SigninToken) throw new Error("no sign-in token");
  const dest = encodeURIComponent(`https://${REGION}.console.aws.amazon.com/connect/federate/${INSTANCE_ID}?destination=${encodeURIComponent(destination)}`);
  return `https://signin.aws.amazon.com/federation?Action=login&Issuer=${encodeURIComponent("easylink-portal")}&Destination=${dest}&SigninToken=${encodeURIComponent(token.SigninToken)}`;
}

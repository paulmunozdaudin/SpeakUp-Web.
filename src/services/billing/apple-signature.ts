import { verify, X509Certificate } from "node:crypto";

/**
 * Checks that a transaction sent by an iPhone was signed by Apple (the
 * "JWS" StoreKit gives with every purchase). A transaction number alone
 * proves nothing: it can be guessed or seen on someone else's receipt. The
 * signed transaction only exists on the phone of whoever bought it.
 * Server only.
 *
 * The same checks as Apple's own server library: the certificates in the
 * header lead to Apple's root, carry Apple's marks for App Store signing,
 * were valid when it was signed, and the signature matches.
 */

/** SHA-256 of "Apple Root CA - G3" (www.apple.com/certificateauthority). */
const APPLE_ROOT_G3 =
  "63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79";

/** Extensions 1.2.840.113635.100.6.11.1 (App Store signing, on the leaf)
 *  and 1.2.840.113635.100.6.2.1 (Apple's intermediate), as they are
 *  written inside a certificate. */
const LEAF_MARK = Buffer.from("060a2a864886f76364060b01", "hex");
const INTERMEDIATE_MARK = Buffer.from("060a2a864886f76364060201", "hex");

export interface AppleTransaction {
  bundleId?: string;
  productId?: string;
  transactionId?: string;
  originalTransactionId?: string;
  expiresDate?: number;
  signedDate?: number;
  environment?: string;
  revocationDate?: number;
}

function validAt(certificate: X509Certificate, time: number): boolean {
  return Date.parse(certificate.validFrom) <= time && time <= Date.parse(certificate.validTo);
}

/** The transaction, or null when it wasn't signed by Apple. */
export function readSignedTransaction(jws: string, rootFingerprint = APPLE_ROOT_G3): AppleTransaction | null {
  try {
    const [header, payload, signature, extra] = jws.split(".");
    if (!header || !payload || !signature || extra !== undefined) return null;
    const { alg, x5c } = JSON.parse(Buffer.from(header, "base64url").toString("utf8")) as { alg?: string; x5c?: string[] };
    if (alg !== "ES256" || !Array.isArray(x5c) || x5c.length !== 3) return null;
    const [leaf, intermediate, root] = x5c.map((certificate) => new X509Certificate(Buffer.from(certificate, "base64")));

    const chained =
      root.fingerprint256 === rootFingerprint &&
      intermediate.ca &&
      intermediate.checkIssued(root) &&
      intermediate.verify(root.publicKey) &&
      leaf.checkIssued(intermediate) &&
      leaf.verify(intermediate.publicKey) &&
      leaf.raw.includes(LEAF_MARK) &&
      intermediate.raw.includes(INTERMEDIATE_MARK);
    if (!chained) return null;

    const signed = verify(
      "sha256",
      Buffer.from(`${header}.${payload}`),
      { key: leaf.publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(signature, "base64url"),
    );
    if (!signed) return null;

    const transaction = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AppleTransaction;
    const when = transaction.signedDate ?? Date.now();
    return [leaf, intermediate, root].every((certificate) => validAt(certificate, when)) ? transaction : null;
  } catch {
    return null;
  }
}

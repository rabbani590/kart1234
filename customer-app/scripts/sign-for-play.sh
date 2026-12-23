#!/usr/bin/env bash
# Signs the Google Play bundle with the shop's private upload key.
#   scripts/sign-for-play.sh app-release.aab <key folder> out.aab
# The key folder holds upload-key.p12 and password.txt. Keep it out of this repository.
set -euo pipefail
in=$1 keys=$2 out=$3
alias=upload
cp "$in" "$out"
zip -qd "$out" 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/*.DSA' 'META-INF/*.EC' 'META-INF/MANIFEST.MF' || true # the public test signature
jarsigner -keystore "$keys/upload-key.p12" -storetype PKCS12 -storepass:file "$keys/password.txt" -sigalg SHA256withRSA -digestalg SHA-256 "$out" "$alias" >/dev/null
want=$(keytool -list -v -keystore "$keys/upload-key.p12" -storepass:file "$keys/password.txt" -alias "$alias" 2>/dev/null | grep -m1 'SHA256:' | tr -d ' \t')
got=$(keytool -printcert -jarfile "$out" 2>/dev/null | grep -m1 'SHA256:' | tr -d ' \t')
[ -n "$want" ] && [ "$want" = "$got" ] || { echo "The signature is not the upload key's." >&2; exit 1; }
echo "Signed: $out"

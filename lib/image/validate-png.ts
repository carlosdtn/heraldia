export function isValidPngBase64(value: string) {
  try {
    const bytes = Buffer.from(value, "base64");
    return (
      bytes.length >= 8 &&
      bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    );
  } catch {
    return false;
  }
}

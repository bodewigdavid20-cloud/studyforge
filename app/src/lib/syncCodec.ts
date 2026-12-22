/**
 * Komprimiert JSON-Objekte per nativer Web CompressionStream (gzip) in kompaktes Base64URL
 * für URL-Fragmente (#import=... / #payload=...) ohne externe Abhängigkeiten.
 * Das URL-Fragment (#...) verlässt laut HTTP-Spec niemals den lokalen Browser.
 */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encodeSyncPayload<T>(data: T): Promise<string> {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(data));
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(jsonBytes);
    writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return 'gz.' + bytesToBase64Url(new Uint8Array(buf));
  }
  return 'raw.' + bytesToBase64Url(jsonBytes);
}

export async function decodeSyncPayload<T>(encoded: string): Promise<T> {
  const isGz = encoded.startsWith('gz.');
  const payload = isGz
    ? encoded.slice(3)
    : encoded.startsWith('raw.')
    ? encoded.slice(4)
    : encoded;

  const bytes = base64UrlToBytes(payload);
  if (isGz) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Dieser Browser unterstützt keine gzip-Dekomprimierung (DecompressionStream).');
    }
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(bytes as unknown as BufferSource);
    writer.close();
    const text = await new Response(ds.readable).text();
    return JSON.parse(text) as T;
  }
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

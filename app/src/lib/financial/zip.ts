// Small, deterministic ZIP32 writer. The template has only XML parts, no macros.
const enc = new TextEncoder();
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  let v = i;
  for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  return v >>> 0;
});
function crc(bytes: Uint8Array) {
  let sum = -1;
  for (const b of bytes) sum = table[(sum ^ b) & 255] ^ (sum >>> 8);
  return (sum ^ -1) >>> 0;
}
function header(size: number, signature: number) {
  const v = new DataView(new ArrayBuffer(size));
  v.setUint32(0, signature, true);
  return v;
}
export function archive(files: Record<string, string>) {
  const entries: BlobPart[] = [],
    index: BlobPart[] = [];
  let offset = 0,
    dir = 0;
  for (const [path, xml] of Object.entries(files)) {
    const name = enc.encode(path),
      bytes = enc.encode(xml);
    const local = header(30, 0x04034b50),
      central = header(46, 0x02014b50);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, crc(bytes), true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
    central.setUint32(42, offset, true);
    entries.push(local.buffer, name, bytes);
    index.push(central.buffer, name);
    offset += 30 + name.length + bytes.length;
    dir += 46 + name.length;
  }
  const end = header(22, 0x06054b50);
  for (const i of [8, 10]) end.setUint16(i, Object.keys(files).length, true);
  end.setUint32(12, dir, true);
  end.setUint32(16, offset, true);
  return new Blob([...entries, ...index, end.buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

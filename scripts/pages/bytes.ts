// Only the integer operations needed by the school's 16-bit PCM encoder.
export class Buffer extends Uint8Array {
  private readonly view = new DataView(this.buffer, this.byteOffset, this.byteLength);
  static alloc(n: number) {
    return new Buffer(n);
  }
  write(s: string, p = 0) {
    this.set(new TextEncoder().encode(s), p);
  }
  writeUInt32LE(n: number, p: number) {
    this.view.setUint32(p, n, true);
  }
  writeUInt16LE(n: number, p: number) {
    this.view.setUint16(p, n, true);
  }
  writeInt16LE(n: number, p: number) {
    this.view.setInt16(p, n, true);
  }
  readInt16LE(p: number) {
    return this.view.getInt16(p, true);
  }
}

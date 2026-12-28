// The microphone is a source only. This worker outputs silence so that the
// learner never hears an amplified copy of the live input through speakers.
class LocalCapture extends AudioWorkletProcessor {
  constructor(){
    super();
    this.block=new Float32Array(2048);
    this.used=0;
    this.start=0;
  }
  process(inputs){
    const channel=inputs[0]?.[0];
    if(!channel?.length)return true;
    if(!this.used)this.start=currentFrame;
    let i=0;
    while(i<channel.length){
      const n=Math.min(this.block.length-this.used,channel.length-i);
      this.block.set(channel.subarray(i,i+n),this.used);
      this.used+=n;
      i+=n;
      if(this.used===this.block.length){
        this.port.postMessage({frame:this.start,pcm:this.block},[this.block.buffer]);
        this.block=new Float32Array(2048);
        this.start=currentFrame+i;
        this.used=0;
      }
    }
    return true;
  }
}
registerProcessor('dm-local-input',LocalCapture);

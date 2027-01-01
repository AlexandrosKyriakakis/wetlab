class MonetaCapture extends AudioWorkletProcessor{
  constructor(){
    super()
    this.frames=new Float32Array(2048)
    this.length=0
  }
  process(inputs){
    const channel=inputs[0]?.[0]
    if(channel)for(const x of channel){
      this.frames[this.length++]=x
      if(this.length===this.frames.length){
        this.port.postMessage(this.frames)
        this.length=0
      }
    }
    return true
  }
}
registerProcessor('moneta-capture',MonetaCapture)

export class Input {
  keys=new Set()
  dx=0
  dy=0
  constructor(canvas,action){
    canvas.onclick=()=>canvas.requestPointerLock()
    document.onpointerlockchange=()=>{
      this.locked=document.pointerLockElement===canvas
      this.keys.clear()
    }
    window.onblur=()=>this.keys.clear()
    window.onkeydown=e=>{
      if(!this.locked||e.repeat)return
      this.keys.add(e.code)
      action(e.code)
    }
    window.onkeyup=e=>this.keys.delete(e.code)
    document.onmousemove=e=>{
      if(this.locked){this.dx+=e.movementX;this.dy+=e.movementY}
    }
  }
}

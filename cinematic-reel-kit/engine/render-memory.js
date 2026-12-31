// Exact-value LRU; eviction never alters size, pixels, authored timing or assets.
export class RenderLRU extends Map {
  constructor(limit,release=()=>{}){super();this.limit=limit;this.release=release;}
  get(k){if(!super.has(k))return undefined;const v=super.get(k);super.delete(k);super.set(k,v);return v;}
  set(k,v){
    if(super.has(k)){const old=super.get(k);super.delete(k);if(old!==v)this.release(old);}
    super.set(k,v);
    while(this.size>this.limit){const first=this.keys().next().value;this.release(super.get(first));super.delete(first);}
    return this;
  }
}
export function memoryProfile(query){
  return new URLSearchParams(query).get('runtime')==='instinct'
    ? {low:true,footage:2,broll:2,backgrounds:3,props:2}
    : {low:false,footage:8,broll:6,backgrounds:Infinity,props:4};
}
export function releaseCanvas(c){c.width=1;c.height=1;}

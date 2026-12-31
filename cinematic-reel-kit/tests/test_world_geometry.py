"""CPU-only deterministic geometry test. Uses bundled Three.js; no rasterized WebGL.
It substitutes ONLY the browser renderer/PMREM bootstrap in a private temp copy.
Optionally export actual mesh/camera/light snapshots for an offline reviewer.
"""
import argparse, pathlib, shutil, subprocess, tempfile, re
ROOT=pathlib.Path(__file__).resolve().parents[1]
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--export');a=parser.parse_args()
    with tempfile.TemporaryDirectory() as name:
        d=pathlib.Path(name)
        for f in ['core3d.js','natural3d.js','world3d.js','world-profiles.js','world-expansion.js','props.js']:
            shutil.copyfile(ROOT/'engine'/f,d/f)
        shutil.copyfile(ROOT/'engine/editing/camera.js',d/'camera.js')
        shutil.copyfile(ROOT/'vendor/three/build/three.module.js',d/'three.js')
        shutil.copyfile(ROOT/'vendor/three/examples/jsm/geometries/RoundedBoxGeometry.js',d/'rounded.js')
        (d/'package.json').write_text('{"type":"module"}')
        p=d/'core3d.js';s=p.read_text().replace("from 'three'","from './three.js'").replace("import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';","").replace("from 'three/addons/geometries/RoundedBoxGeometry.js'","from './rounded.js'")
        s=re.sub(r'export const R=new THREE.WebGLRenderer\([^\n]*\);\nR.setSize.*?;R.setPixelRatio\(1\);', 'export const R={shadowMap:{},capabilities:{getMaxAnisotropy:()=>4}};',s)
        s=re.sub(r'const pmrem=new THREE.PMREMGenerator\(R\).*?roomEnv.dispose\?\.\(\);','const env=null;',s,flags=re.S)
        p.write_text(s)
        p=d/'rounded.js';p.write_text(p.read_text().replace("from 'three'","from './three.js'"))
        shutil.copyfile(ROOT/'tests/world_geometry.mjs',d/'test.mjs')
        subprocess.run(['node',str(d/'test.mjs'),*( [str(pathlib.Path(a.export).resolve())] if a.export else [])],check=True)
if __name__=='__main__': main()

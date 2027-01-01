/** 牆上那面全身鏡：開幕的時候人家送的，上面燙著紅字。走近了真的照得到自己和背後的池子 */
import * as THREE from 'three';
import { STILL } from './plate.ts';
import { Batch, box, canvasTexture, chase, onWall } from './kit.ts';
import { MIRROR } from './layout.ts';
import { FONT } from './signs.ts';

const EDGE = 0.055;
/** 走近鏡子，從一片白亮變成照得到東西的快慢 */
const CLEAR_RATE = 5;
/** 鏡頭離鏡子這麼近才照：倒影要把店裡多畫一遍，再遠鏡子只剩一小條，看不出照了什麼 */
const NEAR_M = 6.3;

/** 燙在鏡子上的紅字，和玻璃上斜斜的反光 */
function print(): THREE.CanvasTexture {
    const [w, h] = [300, Math.round((300 * MIRROR.h) / MIRROR.w)];
    return canvasTexture(w, h, (g) => {
        g.save();
        g.translate(w * 0.36, h * 0.4);
        g.rotate(-0.62);
        for (const [y, tall, alpha] of [[-60, 44, 0.13], [6, 14, 0.1], [190, 26, 0.08]] as const) {
            g.fillStyle = `rgba(255,255,255,${alpha})`;
            g.fillRect(-w * 1.5, y, w * 3, tall);
        }
        g.restore();
        g.fillStyle = '#d6231c';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `46px ${FONT.sign}`;
        [...'開幕誌慶'].forEach((c, i) => g.fillText(c, w / 2 + (i - 1.5) * 60, 40));
        g.font = `25px ${FONT.sign}`;
        [...'里長敬贈'].forEach((c, i) => g.fillText(c, w - 26, h - 170 + i * 33 + (i > 1 ? 12 : 0)));
    });
}

export class Mirror {
    readonly root = new THREE.Group();
    /** 可以照嗎：只有在店裡走的時候才照 */
    on = false;

    /** 這一格真的多畫了一遍 */
    live = false;

    /** 從 `eye` 往 `way` 看過去，看到的是不是鏡子 */
    hit(eye: THREE.Vector3, way: THREE.Vector3): boolean {
        return onWall(MIRROR, eye, way, EDGE);
    }

    /** 沒在照的時候蓋在上面的一片亮 */
    private readonly glass: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
    /** 先畫好的倒影前面擋一塊看不見的，後來畫的牆才不會蓋上去 */
    private readonly pane: THREE.Mesh;
    private readonly eye = new THREE.PerspectiveCamera();
    private readonly flip = new THREE.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * MIRROR.z);
    private readonly corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => new THREE.Vector3(MIRROR.x + (x * MIRROR.w) / 2, MIRROR.y + (y * MIRROR.h) / 2, MIRROR.z)));

    constructor() {
        const { w, h } = MIRROR;
        const b = new Batch();
        for (const s of [-1, 1]) {
            b.add(box(EDGE, h + EDGE * 2, 0.05, 0.012), '#7c2c20', { x: s * (w / 2 + EDGE / 2) }, 'plastic');
            b.add(box(0.012, h, 0.054, 0.003), '#d9a441', { x: s * (w / 2 + 0.004) }, 'metal');
            b.add(box(w + EDGE * 2, EDGE, 0.05, 0.012), '#7c2c20', { y: s * (h / 2 + EDGE / 2) }, 'plastic');
            b.add(box(w, 0.012, 0.054, 0.003), '#d9a441', { y: s * (h / 2 + 0.004) }, 'metal');
        }
        this.eye.layers.enable(STILL);
        const shape = new THREE.PlaneGeometry(w, h);
        this.pane = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ colorWrite: false }));
        this.pane.renderOrder = -10;
        this.pane.visible = false;
        this.glass = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: '#c3d6d2', roughness: 0.12, metalness: 0.75, transparent: true, depthWrite: false }));
        this.glass.position.z = 0.002;
        const words = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: print(), roughness: 0.4, transparent: true, depthWrite: false }));
        words.position.z = 0.004;
        words.renderOrder = 1;
        this.root.add(b.build(false), this.pane, this.glass, words);
        this.root.position.set(MIRROR.x, MIRROR.y, MIRROR.z);
    }

    tick(dt: number, eye: THREE.Vector3): void {
        const { material } = this.glass;
        const near = this.on && eye.distanceTo(this.root.position) < NEAR_M;
        material.opacity = chase(material.opacity, near ? 0 : 1, CLEAR_RATE, dt);
        this.glass.visible = material.opacity > 0.01;
    }

    /**
     * 畫這一格。倒影直接先畫在鏡子那一塊畫面上，不另外開一張貼圖：跟店裡用同一批編好的材質，走近才不會頓。
     * `close` 是擋在鏡頭前面、這一格沒畫的人和牆，鏡子裡還是要有；`signs` 是浮在空中的牌子，鏡子裡不該有；`plain` 是照不到鏡子的時候怎麼畫
     */
    draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, close: readonly THREE.Object3D[], signs: THREE.Object3D, plain: () => void): void {
        camera.updateMatrixWorld();
        // 解析度調低的時候只畫畫布的一塊
        const whole = renderer.getCurrentViewport(new THREE.Vector4());
        const size = new THREE.Vector2(whole.z, whole.w);
        const part = this.glass.material.opacity < 0.99 ? this.onScreen(camera, size) : null;
        this.live = this.pane.visible = part !== null;
        if (!part) {
            plain();
            return;
        }
        const { shadowMap, state, autoClear } = renderer;
        const wall = scene.background as THREE.Color;
        const old = { color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), view: renderer.getViewport(new THREE.Vector4()), shadow: shadowMap.needsUpdate, signs: signs.visible };
        renderer.setClearColor(wall, 1);
        renderer.clear();
        renderer.autoClear = false;
        scene.background = null;
        shadowMap.needsUpdate = false;
        for (const o of close) o.visible = true;
        // 位置算一次，倒影和店裡都用。要在牌子收起來之前算
        scene.updateMatrixWorld();
        scene.matrixWorldAutoUpdate = false;
        this.root.visible = signs.visible = false;

        this.aim(camera, part, size);
        const ratio = renderer.getPixelRatio();
        const at = [part.x / ratio, part.y / ratio, part.w / ratio, part.h / ratio] as const;
        renderer.setViewport(...at);
        renderer.setScissor(...at);
        renderer.setScissorTest(true);
        // 鏡子裡的世界左右相反，每個面的正反面也跟著反過來
        const gl = renderer.getContext();
        state.setFlipSided(false);
        gl.frontFace(gl.CW);
        gl.frontFace = (way) => WebGL2RenderingContext.prototype.frontFace.call(gl, way === gl.CW ? gl.CCW : gl.CW);
        renderer.render(scene, this.eye);
        state.setFlipSided(false);
        Reflect.deleteProperty(gl, 'frontFace');
        gl.frontFace(gl.CCW);
        renderer.setScissorTest(false);
        renderer.setViewport(old.view);

        this.root.visible = true;
        signs.visible = old.signs;
        for (const o of close) o.visible = false;
        shadowMap.needsUpdate = old.shadow;
        renderer.clearDepth();
        renderer.render(scene, camera);
        scene.matrixWorldAutoUpdate = true;
        scene.background = wall;
        renderer.autoClear = autoClear;
        renderer.setClearColor(old.color, old.alpha);
    }

    /** 鏡子在畫面上佔哪一塊（像素，左下角起算）；看不到就是 `null` */
    private onScreen(camera: THREE.PerspectiveCamera, size: THREE.Vector2): { x: number; y: number; w: number; h: number } | null {
        if (camera.position.z < MIRROR.z + 0.05) return null;
        const see = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        let [x0, y0, x1, y1] = [1, 1, -1, -1];
        let behind = 0;
        for (const c of this.corners) {
            const p = new THREE.Vector4(c.x, c.y, c.z, 1).applyMatrix4(see);
            if (p.w <= camera.near) {
                behind++;
                continue;
            }
            [x0, x1] = [Math.min(x0, p.x / p.w), Math.max(x1, p.x / p.w)];
            [y0, y1] = [Math.min(y0, p.y / p.w), Math.max(y1, p.y / p.w)];
        }
        if (behind === this.corners.length) return null;
        // 有一角在鏡頭後面就算不準，整個畫面都畫
        if (behind) [x0, y0, x1, y1] = [-1, -1, 1, 1];
        const px = (v: number, whole: number, round: (n: number) => number) => round((Math.max(-1, Math.min(1, v)) * 0.5 + 0.5) * whole);
        const [x, y] = [px(x0, size.x, Math.floor), px(y0, size.y, Math.floor)];
        const [w, h] = [px(x1, size.x, Math.ceil) - x, px(y1, size.y, Math.ceil) - y];
        return w > 0 && h > 0 ? { x, y, w, h } : null;
    }

    /** 站在鏡子另一邊的鏡頭，只看鏡子那一塊、只看鏡子前面的東西 */
    private aim(camera: THREE.PerspectiveCamera, part: { x: number; y: number; w: number; h: number }, size: THREE.Vector2): void {
        const { eye, flip } = this;
        eye.matrixWorldAutoUpdate = false;
        eye.matrixWorld.multiplyMatrices(flip, camera.matrixWorld);
        eye.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, flip);
        const [sx, sy] = [size.x / part.w, size.y / part.h];
        const [cx, cy] = [(part.x * 2 + part.w) / size.x - 1, (part.y * 2 + part.h) / size.y - 1];
        eye.projectionMatrix.set(sx, 0, 0, -sx * cx, 0, sy, 0, -sy * cy, 0, 0, 1, 0, 0, 0, 0, 1).multiply(camera.projectionMatrix);
        // 把最近看得到的那一面斜過來貼齊鏡面，不然會照到鏡子後面的牆（Lengyel 的 oblique near-plane）
        const near = new THREE.Plane(new THREE.Vector3(0, 0, 1), -MIRROR.z - 0.01).applyMatrix4(eye.matrixWorldInverse);
        const e = eye.projectionMatrix.elements;
        const cut = new THREE.Vector4(near.normal.x, near.normal.y, near.normal.z, near.constant);
        const far = new THREE.Vector4((Math.sign(cut.x) + e[8]!) / e[0]!, (Math.sign(cut.y) + e[9]!) / e[5]!, -1, (1 + e[10]!) / e[14]!);
        cut.multiplyScalar(2 / cut.dot(far));
        [e[2], e[6], e[10], e[14]] = [cut.x, cut.y, cut.z + 1, cut.w];
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    }
}

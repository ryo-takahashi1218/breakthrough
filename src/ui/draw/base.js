// 論理座標に置く変換。毎フレーム save / restore を重ねないように、行列を直接入れる
export function placeAt(ctx, base, x, y, angle = 0, scaleX = 1, scaleY = scaleX) {
  const cos = Math.cos(angle) * base.k;
  const sin = Math.sin(angle) * base.k;
  ctx.setTransform(cos * scaleX, sin * scaleX, -sin * scaleY, cos * scaleY, base.x + x * base.k, base.y + y * base.k);
}

export function stamp(ctx, sprite) {
  ctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.sw, sprite.sh, -sprite.w / 2, -sprite.h / 2, sprite.w, sprite.h);
}

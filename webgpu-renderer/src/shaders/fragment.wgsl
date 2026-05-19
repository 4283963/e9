struct FragmentInput {
  @location(0) color: vec4f,
  @location(1) pointSize: f32,
};

@fragment
fn fs_main(input: FragmentInput, @builtin(position) fragCoord: vec4f) -> @location(0) vec4f {
  let center = vec2f(0.5, 0.5);
  let coord = (fragCoord.xy - floor(fragCoord.xy)) / vec2f(1.0, 1.0);
  let d = length(coord - center);

  if (d > 0.5) {
    discard;
  }

  let alpha = smoothstep(0.5, 0.3, d);
  return vec4f(input.color.rgb, input.color.a * alpha);
}

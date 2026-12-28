/**
 * save.js: makes the MP4 inside the browser, one frame at a time. Nothing is uploaded. The video library only loads
 * when you press the button.
 */
export const SIZES = { "720p": [1280, 720, 6e6], "1080p": [1920, 1080, 12e6], "4K": [3840, 2160, 40e6] };

/** H.264 opens nearly everywhere. The others are for browsers that can't make it. */
export async function whichVideo(size, fps) {
  const { canEncodeVideo } = await import("mediabunny"), [width, height, bitrate] = SIZES[size];
  if (typeof VideoEncoder === "undefined") return null;
  for (const codec of ["avc", "hevc", "vp9", "av1"]) if (await canEncodeVideo(codec, { width, height, bitrate, frameRate: fps })) return codec;
  return null;
}

export async function saveFilm({ stage, film, look, size, fps, codec, onStep, stopped }) {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource } = await import("mediabunny"), [w, h, bitrate] = SIZES[size];
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() }), video = new CanvasSource(stage.canvas, { codec, bitrate, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps }); await output.start();
  const n = Math.round(film.length * fps), t0 = performance.now(); let pause = t0;
  stage.size(w, h);
  try {
    for (let i = 0; i < n; i++) {
      if (stopped()) { await output.cancel(); return null; }
      stage.render(film, i / fps, look); await video.add(i / fps, 1 / fps);
      if (performance.now() - pause > 60) { const done = (i + 1) / n; onStep(done, ((performance.now() - t0) * (1 - done)) / done / 1000); await new Promise((r) => setTimeout(r)); pause = performance.now(); } // let the page breathe
    }
    await output.finalize();
  } catch (e) { if (output.state !== "canceled" && output.state !== "finalized") await output.cancel().catch(() => {}); throw e; }
  return new File([output.target.buffer], `${film.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "film"}.mp4`, { type: "video/mp4" });
}

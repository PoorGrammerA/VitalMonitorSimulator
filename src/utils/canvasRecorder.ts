export interface RecordingResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
}

export function detectBestRecordingFormat(): {
  mimeType: string;
  extension: 'mp4' | 'webm';
  label: string;
} {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm', label: 'WebM' };
  }

  const candidates: Array<{
    mimeType: string;
    extension: 'mp4' | 'webm';
    label: string;
  }> = [
    {
      mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      extension: 'mp4',
      label: 'MP4 (H.264)',
    },
    {
      mimeType: 'video/mp4;codecs=h264,aac',
      extension: 'mp4',
      label: 'MP4 (H.264)',
    },
    {
      mimeType: 'video/mp4',
      extension: 'mp4',
      label: 'MP4',
    },
    {
      mimeType: 'video/webm;codecs=vp9,opus',
      extension: 'webm',
      label: 'WebM (VP9)',
    },
    {
      mimeType: 'video/webm;codecs=vp8,opus',
      extension: 'webm',
      label: 'WebM (VP8)',
    },
    {
      mimeType: 'video/webm',
      extension: 'webm',
      label: 'WebM',
    },
  ];

  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    } catch {
      // continue checking
    }
  }

  return { mimeType: '', extension: 'webm', label: 'WebM' };
}

export class CanvasVideoRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private extension: 'mp4' | 'webm' = 'webm';
  private mimeType = 'video/webm';
  private stream: MediaStream | null = null;

  public start(
    canvas: HTMLCanvasElement,
    audioTrack: MediaStreamTrack | null
  ): { formatLabel: string } {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('현재 브라우저에서는 MediaRecorder 영상 녹화를 지원하지 않습니다.');
    }

    const canvasStream = canvas.captureStream(60);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    if (audioTrack) {
      tracks.push(audioTrack);
    }
    this.stream = new MediaStream(tracks);

    const best = detectBestRecordingFormat();
    this.extension = best.extension;
    this.mimeType = best.mimeType || 'video/webm';
    this.chunks = [];

    const options: MediaRecorderOptions = {
      videoBitsPerSecond: 8_000_000,
    };
    if (best.mimeType) {
      options.mimeType = best.mimeType;
    }

    this.recorder = new MediaRecorder(this.stream, options);
    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.recorder.start(250);
    return { formatLabel: best.label };
  }

  public stop(): Promise<RecordingResult> {
    return new Promise((resolve, reject) => {
      if (!this.recorder) {
        reject(new Error('녹화가 진행 중이 아닙니다.'));
        return;
      }
      const rec = this.recorder;
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.mimeType });
        this.cleanupTracks();
        this.recorder = null;
        this.chunks = [];
        resolve({
          blob,
          mimeType: this.mimeType,
          extension: this.extension,
        });
      };
      rec.onerror = () => {
        this.cleanupTracks();
        this.recorder = null;
        reject(new Error('영상 녹화 중 오류가 발생했습니다.'));
      };
      if (rec.state !== 'inactive') {
        rec.stop();
      }
    });
  }

  private cleanupTracks(): void {
    if (this.stream) {
      // Stop only canvas-captured video tracks, NOT the shared Web Audio destination track
      for (const track of this.stream.getVideoTracks()) {
        track.stop();
      }
      this.stream = null;
    }
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

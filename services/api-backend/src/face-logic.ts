import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import * as faceapi from '@vladmandic/face-api';
import { Canvas, Image, ImageData } from 'canvas';

// @ts-ignore
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

let isLoaded = false;

async function loadModels() {
  if (isLoaded) return;
  await tf.setBackend('cpu');
  await tf.ready();
  const MODEL_URL = 'https://vladmandic.github.io/face-api/model/';
  await Promise.all([
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
  ]);
  isLoaded = true;
  console.log("✅ AI Server Models Loaded (CPU Mode)");
}

export async function getEmbeddingFromImage(base64: string) {
  try {
    await loadModels();
    const img = await Image.from(base64);
    const canvas = new Canvas(img.width, img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const detection = await faceapi
      .detectSingleFace(canvas as any)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) return null;
    return Array.from(detection.descriptor);
  } catch (err) {
    console.error("❌ AI Extraction Error:", err);
    return null;
  }
}

export function compareEmbeddings(d1: number[], d2: number[]) {
  return Math.sqrt(d1.reduce((acc, val, i) => acc + Math.pow(val - d2[i], 2), 0));
}

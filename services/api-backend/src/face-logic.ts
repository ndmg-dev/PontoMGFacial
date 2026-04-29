import * as faceapi from 'face-api.js';
import * as tf from '@tensorflow/tfjs-node';
import { Canvas, Image, ImageData } from 'canvas';
import path from 'path';

// Monkey patch canvas para face-api.js funcionar no Node
(faceapi.env as any).monkeyPatch({ Canvas, Image, ImageData });

let isLoaded = false;

export async function loadModels() {
  if (isLoaded) return;
  const modelPath = path.join(process.cwd(), 'public', 'models');
  
  await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelPath);
  await faceapi.nets.faceLandmark68Net.loadFromDisk(modelPath);
  await faceapi.nets.faceRecognitionNet.loadFromDisk(modelPath);
  
  isLoaded = true;
  console.log("✅ Modelos de Alta Precisão (SSD) carregados no servidor.");
}

export async function getEmbeddingFromImage(base64Image: string) {
  await loadModels();
  
  const img = await (faceapi.env.monkeyPatch as any).Image.fromBuffer(
    Buffer.from(base64Image.split(",")[1], 'base64')
  );

  const result = await faceapi
    .detectSingleFace(img as any)
    .withFaceLandmarks()
    .withFaceDescriptor();

  return result ? Array.from(result.descriptor) : null;
}

export function compareEmbeddings(desc1: number[], desc2: number[]) {
  return faceapi.euclideanDistance(desc1, desc2);
}

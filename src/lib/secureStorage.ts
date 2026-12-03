import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as aesjs from 'aes-js';

const KEY_STORE_KEY = 'supabase-session-encryption-key';
const STORAGE_PREFIX = 'secure:';

let encryptionKeyPromise: Promise<Uint8Array> | null = null;

function getEncryptionKey(): Promise<Uint8Array> {
  if (!encryptionKeyPromise) {
    encryptionKeyPromise = loadOrCreateEncryptionKey().catch((error) => {
      encryptionKeyPromise = null;
      throw error;
    });
  }
  return encryptionKeyPromise;
}

async function loadOrCreateEncryptionKey(): Promise<Uint8Array> {
  const existing = await SecureStore.getItemAsync(KEY_STORE_KEY);
  if (existing) {
    return aesjs.utils.hex.toBytes(existing);
  }

  const keyBytes = await Crypto.getRandomBytesAsync(32);
  await SecureStore.setItemAsync(KEY_STORE_KEY, aesjs.utils.hex.fromBytes(keyBytes));
  return keyBytes;
}

async function encrypt(value: string): Promise<string> {
  const key = await getEncryptionKey();
  const iv = await Crypto.getRandomBytesAsync(16);
  const aesCtr = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(Array.from(iv)));
  const encryptedBytes = aesCtr.encrypt(aesjs.utils.utf8.toBytes(value));
  return `${aesjs.utils.hex.fromBytes(iv)}:${aesjs.utils.hex.fromBytes(encryptedBytes)}`;
}

async function decrypt(value: string): Promise<string | null> {
  try {
    const [ivHex, dataHex] = value.split(':');
    if (!ivHex || !dataHex) return null;
    const key = await getEncryptionKey();
    const iv = aesjs.utils.hex.toBytes(ivHex);
    const encryptedBytes = aesjs.utils.hex.toBytes(dataHex);
    const aesCtr = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(Array.from(iv)));
    const decryptedBytes = aesCtr.decrypt(encryptedBytes);
    return aesjs.utils.utf8.fromBytes(decryptedBytes);
  } catch {
    return null;
  }
}

export const secureStorageAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    const stored = await AsyncStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!stored) return null;
    return decrypt(stored);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    const encrypted = await encrypt(value);
    await AsyncStorage.setItem(`${STORAGE_PREFIX}${key}`, encrypted);
  },
  removeItem: async (key: string): Promise<void> => {
    await AsyncStorage.removeItem(`${STORAGE_PREFIX}${key}`);
  },
};

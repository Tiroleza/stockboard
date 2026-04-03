import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { Env } from '../../config/env.validation';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV recommended for GCM
const AUTH_TAG_LENGTH = 16; // 128-bit auth tag (GCM default)
const KEY_HEX_LENGTH = 64; // 32 bytes = 64 hex chars

@Injectable()
export class AesService {
  private readonly key: Buffer;

  constructor(private readonly config: ConfigService<Env, true>) {
    const hexKey = this.config.get('AES_ENCRYPTION_KEY', { infer: true });

    if (hexKey.length !== KEY_HEX_LENGTH) {
      throw new Error(
        `AES_ENCRYPTION_KEY must be exactly ${KEY_HEX_LENGTH} hex characters (32 bytes). ` +
          `Received ${hexKey.length} characters. ` +
          `Generate one with: openssl rand -hex 32`,
      );
    }

    this.key = Buffer.from(hexKey, 'hex');
  }

  /**
   * Encrypts a plaintext string using AES-256-GCM.
   *
   * @returns Colon-delimited hex string: `<iv>:<authTag>:<ciphertext>`
   */
  encrypt(plaintext: string): string {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });

    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
      iv.toString('hex'),
      authTag.toString('hex'),
      encrypted.toString('hex'),
    ].join(':');
  }

  /**
   * Decrypts a string produced by `encrypt`.
   *
   * @param encrypted Colon-delimited hex string: `<iv>:<authTag>:<ciphertext>`
   * @returns Original plaintext
   * @throws If the format is invalid or authentication fails (tampered data)
   */
  decrypt(encrypted: string): string {
    const parts = encrypted.split(':');
    if (parts.length !== 3) {
      throw new Error(
        'Invalid encrypted format. Expected `<iv>:<authTag>:<ciphertext>` (hex, colon-separated).',
      );
    }

    const [ivHex, authTagHex, ciphertextHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const ciphertext = Buffer.from(ciphertextHex, 'hex');

    const decipher = createDecipheriv(ALGORITHM, this.key, iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }
}

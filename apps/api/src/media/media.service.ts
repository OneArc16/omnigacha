import { BadRequestException, Injectable } from '@nestjs/common';
import { MediaKind, StorageDriver } from '@prisma/client';
import { existsSync } from 'fs';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join, normalize } from 'path';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  DetectedImage,
  detectImageType,
  SUPPORTED_IMAGE_MIME_TYPES,
} from './image-signature';

const MEDIA_ROOT_BY_KIND: Record<MediaKind, string> = {
  [MediaKind.SPLASH_ART]: 'splash-art',
  [MediaKind.CHARACTER_PORTRAIT]: 'portrait',
};

@Injectable()
export class MediaService {
  constructor(private readonly prisma: PrismaService) {}

  async saveSplashArt(
    file: Express.Multer.File,
    createdByUserId: number,
    namespace: 'characters' | 'light-cones' | 'relic-sets',
    slug: string,
  ) {
    return this.saveImageAsset(
      file,
      createdByUserId,
      MediaKind.SPLASH_ART,
      namespace,
      slug,
    );
  }

  async saveCharacterPortrait(
    file: Express.Multer.File,
    createdByUserId: number,
    slug: string,
  ) {
    return this.saveImageAsset(
      file,
      createdByUserId,
      MediaKind.CHARACTER_PORTRAIT,
      'characters',
      slug,
    );
  }

  private async saveImageAsset(
    file: Express.Multer.File,
    createdByUserId: number,
    kind: MediaKind,
    namespace: 'characters' | 'light-cones' | 'relic-sets',
    slug: string,
  ) {
    const image = this.detectImage(file);

    const root = MEDIA_ROOT_BY_KIND[kind];
    const storageKey = normalize(
      `${root}/${namespace}/${slug}-${randomUUID()}${image.extension}`,
    ).replace(/\\/g, '/');
    const uploadRoot = this.getUploadRoot();
    const absolutePath = join(uploadRoot, storageKey);

    await mkdir(join(uploadRoot, root, namespace), {
      recursive: true,
    });
    await writeFile(absolutePath, file.buffer);

    return this.prisma.mediaAsset.create({
      data: {
        kind,
        storageDriver: StorageDriver.LOCAL,
        storageKey,
        publicUrl: this.buildPublicUrl(storageKey),
        mimeType: image.mimeType,
        sizeBytes: file.size,
        createdByUserId,
      },
    });
  }

  async deleteAsset(assetId: number) {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id: assetId },
    });

    if (!asset) {
      return;
    }

    const absolutePath = join(this.getUploadRoot(), asset.storageKey);
    if (existsSync(absolutePath)) {
      await unlink(absolutePath).catch(() => undefined);
    }

    await this.prisma.mediaAsset.delete({ where: { id: assetId } });
  }

  /** Trusts the file content only: client file names and MIME types can lie. */
  private detectImage(file: Express.Multer.File): DetectedImage {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Image file is required');
    }

    const image = detectImageType(file.buffer);
    if (!image) {
      throw new BadRequestException(
        `Only these image formats are allowed: ${SUPPORTED_IMAGE_MIME_TYPES.join(', ')}`,
      );
    }

    return image;
  }

  private buildPublicUrl(storageKey: string) {
    return `/media/${storageKey.replace(/\\/g, '/')}`;
  }

  private getUploadRoot() {
    return join(process.cwd(), 'uploads');
  }
}

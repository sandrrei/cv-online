import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import puppeteer, { Browser } from 'puppeteer-core';
import { CvService, DATA_DIR } from '../cv/cv.service';
import { renderCvHtml } from './cv-template';

export interface PdfVariant {
  full: boolean; // phone number included
  photo: boolean; // photo included (only with full)
}

const PHOTO_FILES = ['photo.jpg', 'photo.jpeg', 'photo.png'];

@Injectable()
export class PdfService implements OnModuleDestroy {
  private readonly logger = new Logger(PdfService.name);
  private browser?: Promise<Browser>;
  // One cached PDF per variant; rebuilt only when cv.json or the photo changes
  private readonly cache = new Map<string, { stamp: string; pdf: Buffer }>();
  private readonly pending = new Map<string, Promise<Buffer>>();

  constructor(private readonly cvService: CvService) {}

  private photoFile(): string | null {
    for (const name of PHOTO_FILES) {
      const file = path.join(DATA_DIR, name);
      if (fs.existsSync(file)) return file;
    }
    return null;
  }

  private stamp(variant: PdfVariant): string {
    const cvFile = this.cvService.getSourceFile();
    const parts = [fs.existsSync(cvFile) ? fs.statSync(cvFile).mtimeMs : 0];
    const photo = variant.photo ? this.photoFile() : null;
    if (photo) parts.push(fs.statSync(photo).mtimeMs);
    return parts.join(':');
  }

  // "Sandro Rei" -> "Sandro_Rei_CV"
  fileBase(): string {
    const name = String(this.cvService.getProfile().name || 'CV').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return `${name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')}_CV`;
  }

  async getPdf(variant: PdfVariant): Promise<Buffer> {
    const key = `${variant.full}:${variant.photo}`;
    const stamp = this.stamp(variant);
    const cached = this.cache.get(key);
    if (cached && cached.stamp === stamp) return cached.pdf;

    // Several requests at once share one render instead of starting several
    let job = this.pending.get(key);
    if (!job) {
      job = this.render(variant)
        .then((pdf) => {
          this.cache.set(key, { stamp, pdf });
          return pdf;
        })
        .finally(() => this.pending.delete(key));
      this.pending.set(key, job);
    }
    return job;
  }

  private async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      this.browser = puppeteer
        .launch({
          executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
          args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
        })
        .then((b) => {
          b.on('disconnected', () => (this.browser = undefined));
          return b;
        })
        .catch((e) => {
          this.browser = undefined;
          throw e;
        });
    }
    return this.browser;
  }

  private async render(variant: PdfVariant): Promise<Buffer> {
    const cv = this.cvService.getProfile();
    let photoDataUri: string | null = null;
    const photo = variant.photo ? this.photoFile() : null;
    if (photo) {
      const mime = photo.endsWith('.png') ? 'image/png' : 'image/jpeg';
      photoDataUri = `data:${mime};base64,${fs.readFileSync(photo).toString('base64')}`;
    }

    const html = renderCvHtml(cv, { showPhone: variant.full, photoDataUri });
    const page = await (await this.getBrowser()).newPage();
    try {
      await page.setJavaScriptEnabled(false);
      await page.setContent(html, { waitUntil: 'load', timeout: 15000 });
      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '16mm', bottom: '16mm', left: '18mm', right: '18mm' },
      });
      this.logger.log(`Rendered PDF (full=${variant.full}, photo=${!!photoDataUri})`);
      return Buffer.from(pdf);
    } finally {
      await page.close();
    }
  }

  async onModuleDestroy() {
    if (this.browser) await (await this.browser).close().catch(() => undefined);
  }
}

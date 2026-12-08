import { Controller, ForbiddenException, Get, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { createHash, timingSafeEqual } from 'crypto';
import { PdfService } from './pdf.service';

// GET /cv.pdf                     -> public PDF: no phone number, no photo
// GET /cv.pdf?key=SECRET          -> full PDF: with phone number
// GET /cv.pdf?key=SECRET&photo=1  -> full PDF with photo (data/photo.jpg)
// SECRET is the CV_PDF_KEY environment variable. Without it, only the public PDF exists.
@Controller()
export class PdfController {
  constructor(private readonly pdfService: PdfService) {}

  private keyMatches(given: string): boolean {
    const secret = process.env.CV_PDF_KEY;
    if (!secret) return false;
    const a = createHash('sha256').update(given).digest();
    const b = createHash('sha256').update(secret).digest();
    return timingSafeEqual(a, b);
  }

  @Get('cv.pdf')
  async getPdf(
    @Query('key') key: string | undefined,
    @Query('photo') photo: string | undefined,
    @Res() res: Response,
  ) {
    let full = false;
    if (key !== undefined) {
      if (!this.keyMatches(String(key))) throw new ForbiddenException('Invalid key');
      full = true;
    }
    const withPhoto = full && (photo === '1' || photo === 'true');

    const pdf = await this.pdfService.getPdf({ full, photo: withPhoto });
    const name = `${this.pdfService.fileBase()}${withPhoto ? '_photo' : ''}.pdf`;
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': full ? 'private, no-store' : 'public, max-age=300',
      'X-Robots-Tag': full ? 'noindex' : 'all',
    });
    res.send(pdf);
  }
}

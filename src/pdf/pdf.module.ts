import { Module } from '@nestjs/common';
import { CvModule } from '../cv/cv.module';
import { PdfController } from './pdf.controller';
import { PdfService } from './pdf.service';

@Module({
  imports: [CvModule],
  controllers: [PdfController],
  providers: [PdfService],
})
export class PdfModule {}

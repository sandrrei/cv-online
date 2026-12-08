import { Module } from '@nestjs/common';
import { CvModule } from './cv/cv.module';
import { PdfModule } from './pdf/pdf.module';

@Module({
  imports: [CvModule, PdfModule],
})
export class AppModule {}

import { ChangeDetectorRef, Component, Input, OnChanges, inject } from '@angular/core';
import QRCode from 'qrcode';

@Component({
  selector: 'app-qr-code',
  standalone: true,
  template: `
    @if (dataUrl) {
      <img [src]="dataUrl" alt="Ticket QR code" class="mx-auto h-44 w-44" />
    } @else if (error) {
      <p class="text-xs text-rose-700" role="alert">{{ error }}</p>
    } @else {
      <div class="mx-auto h-44 w-44 animate-pulse rounded-xl bg-slate-100" aria-label="Generating QR code"></div>
    }
  `,
})
export class QrCodeComponent implements OnChanges {
  @Input({ required: true }) value = '';

  private readonly changeDetector = inject(ChangeDetectorRef);
  private generation = 0;
  dataUrl = '';
  error = '';

  ngOnChanges(): void {
    const generation = ++this.generation;
    this.dataUrl = '';
    this.error = '';
    QRCode.toDataURL(this.value, { errorCorrectionLevel: 'M', margin: 2, width: 220 })
      .then((dataUrl) => {
        if (generation === this.generation) this.dataUrl = dataUrl;
        this.changeDetector.markForCheck();
      })
      .catch(() => {
        if (generation === this.generation) this.error = 'Unable to render this ticket QR code.';
        this.changeDetector.markForCheck();
      });
  }
}

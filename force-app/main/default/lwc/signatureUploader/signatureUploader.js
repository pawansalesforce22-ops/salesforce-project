import { LightningElement, api } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import verifySignatureStatus from '@salesforce/apex/SignatureFileService.verifySignatureStatus';

export default class SignatureUploader extends LightningElement {
    @api recordId;

    handleUploadFinished(event) {
        const uploadedFiles = event.detail.files;

        this.showToast('Upload complete', 'Checking signature...', 'info');

        setTimeout(() => {
            verifySignatureStatus({ accountId: this.recordId })
                .then(result => {
                    this.showToast(
                        result.success ? 'Success' : 'Warning',
                        result.message,
                        result.success ? 'success' : 'warning'
                    );
                })
                .catch(error => {
                    this.showToast('Error', error.body.message, 'error');
                });
        }, 800);
    }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({
            title, message, variant
        }));
    }
}
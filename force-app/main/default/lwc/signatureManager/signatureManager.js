import { LightningElement, api, wire, track } from 'lwc';
import { getRecord } from 'lightning/uiRecordApi';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getAccountSignatures from '@salesforce/apex/SignatureController.getAccountSignatures';

const FIELDS = ['Account.Name', 'Account.Signature_Owner__c'];

export default class SignatureManager extends LightningElement {
    @api recordId;
    @track account = {};
    @track signatures = [];
    @track error;
    acceptedFormats = ['.png', '.jpg', '.jpeg', '.gif'];
    loading = false;

    @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
    wiredAccount({ error, data }) {
        if (data) {
            this.account = data;
            this.loadSignatures();
        } else if (error) {
            this.error = this.reduceErrors(error);
            console.error('Error loading account:', error);
        }
    }

    loadSignatures() {
        this.loading = true;
        getAccountSignatures({ accountId: this.recordId })
            .then(result => {
                this.signatures = result.map(sig => {
                    return {
                        ...sig,
                        FormattedSize: this.formatFileSize(sig.ContentSize),
                        FormattedDate: this.formatDate(sig.CreatedDate),
                        DownloadUrl: `/sfc/servlet.shepherd/version/download/${sig.LatestPublishedVersionId}`
                    };
                });
                this.error = null;
            })
            .catch(error => {
                this.error = this.reduceErrors(error);
                console.error('Error loading signatures:', error);
            })
            .finally(() => {
                this.loading = false;
            });
    }

    handleUploadFinished(event) {
        const uploadedFiles = event.detail.files;
        console.log('Uploaded files:', uploadedFiles);
        
        // Show success message
        this.showToast('Success', 'Signature uploaded successfully. File will be renamed automatically.', 'success');
        
        // Refresh the signatures list after a short delay to allow for backend processing
        setTimeout(() => {
            this.loadSignatures();
        }, 1000);
    }

    handleImageError(event) {
        // Handle broken images
        event.target.style.display = 'none';
    }

    formatFileSize(bytes) {
        if (!bytes) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    formatDate(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    showToast(title, message, variant) {
        const toastEvent = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        });
        this.dispatchEvent(toastEvent);
    }

    reduceErrors(errors) {
        if (!errors) return 'Unknown error';
        
        if (Array.isArray(errors)) {
            return errors.map(error => this.getErrorMessage(error)).join(', ');
        } else if (typeof errors === 'object') {
            return this.getErrorMessage(errors);
        }
        return errors.toString();
    }

    getErrorMessage(error) {
        if (error.body && error.body.message) {
            return error.body.message;
        } else if (error.message) {
            return error.message;
        }
        return error.toString();
    }

    get accountName() {
        return this.account.fields ? this.account.fields.Name.value : '';
    }

    get signatureOwnerName() {
        return this.account.fields && this.account.fields.Signature_Owner__c ? 
               this.account.fields.Signature_Owner__c.displayValue : 'Not assigned';
    }

    get hasSignatures() {
        return this.signatures && this.signatures.length > 0;
    }

    get isUploadDisabled() {
        return !this.recordId || this.loading;
    }
}
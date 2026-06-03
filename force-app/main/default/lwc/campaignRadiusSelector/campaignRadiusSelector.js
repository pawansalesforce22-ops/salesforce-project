import { LightningElement, api, track } from 'lwc';
import searchAccounts from '@salesforce/apex/CampaignRadiusController.searchAccountsByRadius';
import addAccountsToCampaign from '@salesforce/apex/CampaignRadiusController.addAccountsToCampaign';
import getAccountCount from '@salesforce/apex/CampaignRadiusController.getAccountCount';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

export default class CampaignRadiusSelector extends LightningElement {
    @api recordId; // Campaign Id
    
    @track latitude = '';
    @track longitude = '';
    @track radius = 10; // Default radius in miles
    @track accounts = [];
    @track selectedAccounts = new Set();
    @track isLoading = false;
    @track showResults = false;
    @track totalCount = 0;
    @track previewCount = 0;
    @track showPreview = false;
    @track processedAccounts = [];
    
    // Radius options for dropdown
    radiusOptions = [
        { label: '5 miles', value: 5 },
        { label: '10 miles', value: 10 },
        { label: '25 miles', value: 25 },
        { label: '50 miles', value: 50 },
        { label: '100 miles', value: 100 },
        { label: '250 miles', value: 250 }
    ];

    // Error handling
    @track error;
    
    // Pagination properties
    currentPage = 1;
    pageSize = 50;
    
    // Getters for HTML template conditions
    get previewButtonDisabled() {
        return this.isLoading || !this.latitude || !this.longitude;
    }
    
    get searchButtonDisabled() {
        return this.isLoading || !this.latitude || !this.longitude;
    }
    
    get addToCampaignDisabled() {
        return this.selectedAccounts.size === 0 || this.isLoading;
    }
    
    get selectAllChecked() {
        return this.selectedAccounts.size === this.totalCount && this.totalCount > 0;
    }
    
    get previousPageDisabled() {
        return this.currentPage <= 1 || this.isLoading;
    }
    
    get nextPageDisabled() {
        return this.currentPage >= this.totalPages || this.isLoading;
    }
    
    get totalPages() {
        return Math.ceil(this.totalCount / this.pageSize);
    }
    
    get showPagination() {
        return this.totalCount > this.pageSize;
    }
    
    get selectedCount() {
        return this.selectedAccounts.size;
    }
    
    // Method to process accounts for display
    getProcessedAccounts() {
        const start = (this.currentPage - 1) * this.pageSize;
        const end = start + this.pageSize;
        const paginatedAccounts = this.accounts.slice(start, end);
        
        // Process accounts to add distance and selection status
        return paginatedAccounts.map(account => {
            const distanceKm = account.distance || 0;
            const distanceMiles = (distanceKm / 1.60934).toFixed(1);
            const isSelected = this.selectedAccounts.has(account.Id);
            
            return {
                ...account,
                distanceMiles: distanceMiles,
                isSelected: isSelected
            };
        });
    }
    
    // Update processed accounts when dependencies change
    updateProcessedAccounts() {
        this.processedAccounts = this.getProcessedAccounts();
    }
    
    // Lifecycle hook
    renderedCallback() {
        this.updateProcessedAccounts();
    }
    
    handleLatitudeChange(event) {
        this.latitude = event.target.value;
    }
    
    handleLongitudeChange(event) {
        this.longitude = event.target.value;
    }
    
    handleRadiusChange(event) {
        this.radius = parseInt(event.target.value, 10);
    }
    
    // Get current location using browser geolocation
    getCurrentLocation() {
        this.isLoading = true;
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    this.latitude = position.coords.latitude.toFixed(6);
                    this.longitude = position.coords.longitude.toFixed(6);
                    this.isLoading = false;
                },
                (error) => {
                    this.error = 'Unable to retrieve your location. Please enter manually.';
                    this.isLoading = false;
                }
            );
        } else {
            this.error = 'Geolocation is not supported by this browser.';
            this.isLoading = false;
        }
    }
    
    // Preview count without loading all records
    async previewSearch() {
        if (!this.validateInputs()) return;
        
        this.isLoading = true;
        try {
            this.previewCount = await getAccountCount({
                latitude: parseFloat(this.latitude),
                longitude: parseFloat(this.longitude),
                radiusMiles: this.radius
            });
            this.showPreview = true;
            
            if (this.previewCount >= 4000) {
                this.error = 'Warning: Search returned ' + this.previewCount + 
                           ' accounts. Only the first 4000 will be displayed.';
            }
        } catch (error) {
            this.error = 'Error previewing search: ' + error.body.message;
        }
        this.isLoading = false;
    }
    
    // Perform full search
    async performSearch() {
        if (!this.validateInputs()) return;
        
        this.isLoading = true;
        this.showResults = false;
        
        try {
            const accountsData = await searchAccounts({
                latitude: parseFloat(this.latitude),
                longitude: parseFloat(this.longitude),
                radiusMiles: this.radius
            });
            
            this.accounts = accountsData || [];
            this.totalCount = this.accounts.length;
            this.selectedAccounts.clear();
            this.showResults = true;
            this.showPreview = false;
            this.currentPage = 1; // Reset to first page
            this.error = null;
            
            // Update processed accounts
            this.updateProcessedAccounts();
            
        } catch (error) {
            this.error = 'Error searching accounts: ' + error.body.message;
        }
        this.isLoading = false;
    }
    
    validateInputs() {
        if (!this.latitude || !this.longitude) {
            this.error = 'Please enter both latitude and longitude';
            return false;
        }
        
        const lat = parseFloat(this.latitude);
        const lng = parseFloat(this.longitude);
        
        if (isNaN(lat) || lat < -90 || lat > 90) {
            this.error = 'Latitude must be between -90 and 90';
            return false;
        }
        
        if (isNaN(lng) || lng < -180 || lng > 180) {
            this.error = 'Longitude must be between -180 and 180';
            return false;
        }
        
        this.error = null;
        return true;
    }
    
    handleAccountSelection(event) {
        const accountId = event.target.dataset.id;
        const isChecked = event.target.checked;
        
        if (isChecked) {
            this.selectedAccounts.add(accountId);
        } else {
            this.selectedAccounts.delete(accountId);
        }
        
        // Update processed accounts to reflect selection change
        this.updateProcessedAccounts();
    }
    
    selectAll(event) {
        const isChecked = event.target.checked;
        
        // Get all account IDs on current page
        const pageAccountIds = this.processedAccounts.map(acc => acc.Id);
        
        if (isChecked) {
            // Add all current page accounts to selection
            pageAccountIds.forEach(id => this.selectedAccounts.add(id));
        } else {
            // Remove all current page accounts from selection
            pageAccountIds.forEach(id => this.selectedAccounts.delete(id));
        }
        
        // Update processed accounts
        this.updateProcessedAccounts();
    }
    
    async addToCampaign() {
        if (this.selectedAccounts.size === 0) {
            this.error = 'Please select at least one account';
            return;
        }
        
        this.isLoading = true;
        try {
            const result = await addAccountsToCampaign({
                campaignId: this.recordId,
                accountIds: Array.from(this.selectedAccounts)
            });
            
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Success',
                    message: result,
                    variant: 'success'
                })
            );
            
            // Reset selection
            this.selectedAccounts.clear();
            this.updateProcessedAccounts();
            
        } catch (error) {
            this.error = 'Error adding to campaign: ' + error.body.message;
        }
        this.isLoading = false;
    }
    
    previousPage() {
        if (this.currentPage > 1) {
            this.currentPage--;
            this.updateProcessedAccounts();
        }
    }
    
    nextPage() {
        if (this.currentPage < this.totalPages) {
            this.currentPage++;
            this.updateProcessedAccounts();
        }
    }
}
public with sharing class CampaignRadiusController {
    
    @AuraEnabled(cacheable=true)
    public static List<Account> searchAccountsByRadius(Decimal latitude, Decimal longitude, Decimal radiusMiles) {
        if (latitude == null || longitude == null || radiusMiles == null) {
            return new List<Account>();
        }
        
        // Convert miles to kilometers (since Salesforce uses km)
        Decimal radiusKm = radiusMiles * 1.60934;
        
        // Using SOQL distance query with GEOLOCATION function
        String query = 'SELECT Id, Name, BillingStreet, BillingCity, ' +
                      'BillingState, BillingPostalCode, BillingCountry, ' +
                      'Phone, Website, ' +
                      'DISTANCE(BillingAddress, GEOLOCATION(:latitude, :longitude), \'km\') distance ' +
                      'FROM Account ' +
                      'WHERE BillingLatitude != NULL ' +
                      'AND BillingLongitude != NULL ' +
                      'AND DISTANCE(BillingAddress, GEOLOCATION(:latitude, :longitude), \'km\') <= :radiusKm ' +
                      'ORDER BY distance ' +
                      'LIMIT 4000';
        
        return Database.query(query);
    }
    
    @AuraEnabled
    public static String addAccountsToCampaign(String campaignId, List<String> accountIds) {
        try {
            List<CampaignMember> membersToAdd = new List<CampaignMember>();
            
            for (String accountId : accountIds) {
                // Create CampaignMember for each Account
                // Note: This assumes Account is related via Contact or Lead
                // Adjust based on your CampaignMember setup
                CampaignMember member = new CampaignMember(
                    CampaignId = campaignId,
                    // You might need to adjust this based on your data model
                    // This example adds as Lead/Contact placeholder
                    Status = 'Sent'
                );
                membersToAdd.add(member);
            }
            
            if (!membersToAdd.isEmpty()) {
                insert membersToAdd;
                return 'Success: ' + membersToAdd.size() + ' accounts added to campaign.';
            }
            return 'No accounts to add.';
            
        } catch (Exception e) {
            throw new AuraHandledException('Error adding accounts to campaign: ' + e.getMessage());
        }
    }
    
    @AuraEnabled(cacheable=true)
    public static Integer getAccountCount(Decimal latitude, Decimal longitude, Decimal radiusMiles) {
        if (latitude == null || longitude == null || radiusMiles == null) {
            return 0;
        }
        
        Decimal radiusKm = radiusMiles * 1.60934;
        
        return [SELECT COUNT() 
                FROM Account 
                WHERE BillingLatitude != NULL 
                AND BillingLongitude != NULL 
                AND DISTANCE(BillingAddress, GEOLOCATION(:latitude, :longitude), 'km') <= :radiusKm
                LIMIT 4001];
    }
}
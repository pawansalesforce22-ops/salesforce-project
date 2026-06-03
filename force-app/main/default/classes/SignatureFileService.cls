public with sharing class SignatureFileService {
    public static void processSignatureFiles(List<ContentVersion> newFiles) {
        
        Map<Id, List<ContentDocument>> accountFiles = new Map<Id, List<ContentDocument>>();
        
        Set<Id> accountIds = new Set<Id>();
        
        for (ContentVersion cv : newFiles) {
            if (cv.FirstPublishLocationId != null) {
                accountIds.add(cv.FirstPublishLocationId);
            }
        }
        
        if (accountIds.isEmpty()) return;
        
        List<ContentDocumentLink> links = [
            SELECT LinkedEntityId,
            ContentDocument.Id,
            ContentDocument.Title,
            ContentDocument.CreatedDate
            FROM ContentDocumentLink
            WHERE LinkedEntityId IN :accountIds
            ORDER BY ContentDocument.CreatedDate DESC
        ];
        
        for (ContentDocumentLink l : links) {
            if (!accountFiles.containsKey(l.LinkedEntityId)) {
                accountFiles.put(l.LinkedEntityId, new List<ContentDocument>());
            }
            accountFiles.get(l.LinkedEntityId).add(l.ContentDocument);
        }
        
        List<ContentDocument> oldFileUpdates = new List<ContentDocument>();
        
        for (ContentVersion cv : newFiles) {
            
            Id accId = cv.FirstPublishLocationId;
            
            if (accountFiles.containsKey(accId)) {
                for (ContentDocument doc : accountFiles.get(accId)) {
                    
                    if (doc.Id == cv.ContentDocumentId)
                        continue;
                    
                    if (!doc.Title.startsWith('Legacy – ')) {
                        doc.Title = 'Legacy – ' + doc.Title;
                        oldFileUpdates.add(doc);
                    }
                }
            }
        }
        
        if (!oldFileUpdates.isEmpty()) {
            update oldFileUpdates;
        }
        
        
        Map<Id, Account> accMap = new Map<Id, Account>(
            [SELECT Id, Name FROM Account WHERE Id IN :accountIds]
        );
        
        List<ContentDocument> newFileUpdates = new List<ContentDocument>();
        List<Account> accountsToUpdate = new List<Account>();
        
        String today = Datetime.now().format('yyyy-MM-dd');
        
        
        for (ContentVersion cv : newFiles) {
            
            Account acc = accMap.get(cv.FirstPublishLocationId);
            
            ContentDocument doc = [
                SELECT Id, Title
                FROM ContentDocument
                WHERE Id = :cv.ContentDocumentId
                LIMIT 1
            ];
            
            doc.Title = 'Signature – ' + acc.Name + ' – ' + today;
            newFileUpdates.add(doc);
            
            
            acc.Has_Signature__c = true;
            accountsToUpdate.add(acc);
        }
        
        if (!newFileUpdates.isEmpty()) update newFileUpdates;
        if (!accountsToUpdate.isEmpty()) update accountsToUpdate;
    }
    
    @AuraEnabled(cacheable=false)
    public static SignatureStatusResponse verifySignatureStatus(Id accountId) {
        
        SignatureStatusResponse response = new SignatureStatusResponse();
        
        List<ContentDocumentLink> links = [
            SELECT ContentDocument.Title,
            ContentDocument.CreatedDate
            FROM ContentDocumentLink
            WHERE LinkedEntityId = :accountId
            ORDER BY ContentDocument.CreatedDate DESC
            LIMIT 1
        ];
        
        if (links.isEmpty()) {
            response.success = false;
            response.message = 'No signature file found.';
            return response;
        }
        
        String fileName = links[0].ContentDocument.Title;
        
        if (fileName.startsWith('Signature – ')) {
            response.success = true;
            response.message = 'Signature updated successfully.';
        } else {
            response.success = false;
            response.message = 'Signature exists but is not properly named yet.';
        }
        
        return response;
    }
    public class SignatureStatusResponse {
        @AuraEnabled public Boolean success;
        @AuraEnabled public String message;
    }
}
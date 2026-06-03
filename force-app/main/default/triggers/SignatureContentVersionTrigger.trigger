trigger SignatureContentVersionTrigger on ContentVersion (after insert) {

    List<ContentVersion> accountFiles = new List<ContentVersion>();

    for (ContentVersion cv : Trigger.new) {
        if (cv.FirstPublishLocationId != null &&
            String.valueOf(cv.FirstPublishLocationId).startsWith('001')) {
            accountFiles.add(cv);
        }
    }

    if (!accountFiles.isEmpty()) {
        SignatureFileService.processSignatureFiles(accountFiles);
    }
}
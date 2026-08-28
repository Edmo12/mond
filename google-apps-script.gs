const SHEET_NAME = 'Candidatures';

function doPost(event) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME)
    || SpreadsheetApp.getActiveSpreadsheet().insertSheet(SHEET_NAME);
  const application = JSON.parse(event.postData.contents);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'Référence', 'Date', 'Prénom', 'Nom', 'Email', 'Téléphone', 'Nationalité',
      'Domaine', 'Pays de destination', 'Université', 'Niveau', 'Année d’entrée', 'Message'
    ]);
  }

  sheet.appendRow([
    application.reference, application.submittedAt, application.firstName, application.lastName,
    application.email, application.phone, application.nationality, application.domain,
    application.destination, application.university, application.level, application.intake,
    application.message || ''
  ]);

  return ContentService.createTextOutput(JSON.stringify({ success: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

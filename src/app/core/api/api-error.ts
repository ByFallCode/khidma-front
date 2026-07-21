import { HttpErrorResponse } from '@angular/common/http';

const messages: Record<string, string> = {
  AUTH_BAD_CREDENTIALS: 'Identifiant ou mot de passe incorrect.',
  VALIDATION_INVALID_ENTITY: 'Certaines informations sont invalides.',
  USER_NOT_AUTHENTICATED: 'Votre session a expiré. Veuillez vous reconnecter.',
  RESIDENCE_LABEL_REQUIRED: 'Le nom de la résidence est obligatoire.',
  RESIDENCE_ADDRESS_REQUIRED: 'L’adresse de la résidence est obligatoire.',
  RESIDENCE_PHONE_REQUIRED: 'Le téléphone de la résidence est obligatoire.',
  RESIDENCE_MANAGER_LAST_NAME_REQUIRED: 'Le nom du responsable est obligatoire.',
  RESIDENCE_MANAGER_FIRST_NAME_REQUIRED: 'Le prénom du responsable est obligatoire.',
  RESIDENCE_MANAGER_PHONE_REQUIRED: 'Le téléphone du responsable est obligatoire.',
  RESIDENCE_MANAGER_REQUIRED: 'Un responsable doit être associé à la résidence.',
  PAVILLON_LABEL_REQUIRED: 'Le nom du pavillon est obligatoire.',
  PAVILLON_RESIDENCE_REQUIRED: 'Une résidence doit être associée au pavillon.',
  CHAMBRE_NUMBER_REQUIRED: 'Le numéro de la chambre est obligatoire.',
  CHAMBRE_CAPACITY_REQUIRED: 'La capacité de la chambre est obligatoire.',
  CHAMBRE_CAPACITY_POSITIVE: 'La capacité de la chambre ne peut pas être négative.',
  CHAMBRE_PAVILLON_REQUIRED: 'Un pavillon doit être associé à la chambre.',
  CHAMBRE_ID_REQUIRED: 'La chambre à modifier est introuvable.',
  CHAMBRE_HAS_ACTIVITY:
    'Cette chambre ne peut pas être supprimée car elle possède des réservations.',
  PAVILLON_HAS_ACTIVITY:
    'Ce pavillon ne peut pas être supprimé car une de ses chambres est utilisée.',
  RESIDENCE_HAS_ACTIVITY:
    'Cette résidence ne peut pas être supprimée car elle possède des réservations.',
  USER_FIRST_NAME_REQUIRED: 'Le prénom est obligatoire.',
  USER_LAST_NAME_REQUIRED: 'Le nom est obligatoire.',
  USER_PHONE_REQUIRED: 'Le téléphone est obligatoire.',
  USER_PHONE_ALREADY_USED: 'Ce numéro de téléphone est déjà utilisé par un autre compte.',
  ASSIGNMENT_AGENT_REQUIRED: 'Sélectionnez un agent.',
  ASSIGNMENT_RESIDENCE_REQUIRED: 'Sélectionnez une résidence.',
  ASSIGNMENT_RESPONSIBILITIES_REQUIRED: 'Sélectionnez au moins une responsabilité.',
  ACCUEILLANT_RESIDENCE_REQUIRED: 'Sélectionnez la résidence de l’accueillant.',
  ACCUEILLANT_ID_REQUIRED: 'L’accueillant à modifier est introuvable.',
  RESPONSABLE_FIRST_NAME_REQUIRED: 'Le prénom du responsable est obligatoire.',
  RESPONSABLE_LAST_NAME_REQUIRED: 'Le nom du responsable est obligatoire.',
  RESPONSABLE_PHONE_REQUIRED: 'Le téléphone du responsable est obligatoire.',
  RESPONSABLE_RESIDENCE_REQUIRED: 'Sélectionnez la résidence du responsable.',
  RESPONSABLE_ROOM_RESIDENCE_MISMATCH:
    'Toutes les chambres doivent appartenir à la résidence sélectionnée.',
  DELEGATION_NAME_REQUIRED: 'Le nom de la délégation est obligatoire.',
  DELEGATION_SIZE_REQUIRED: 'L’effectif de la délégation est obligatoire.',
  DELEGATION_SIZE_BELOW_REGISTERED:
    'L’effectif ne peut pas être inférieur au nombre de personnes déjà enregistrées.',
  DELEGATION_LEADER_REQUIRED: 'Le chef de délégation est obligatoire.',
  INVITE_FIRST_NAME_REQUIRED: 'Le prénom de l’invité est obligatoire.',
  INVITE_LAST_NAME_REQUIRED: 'Le nom de l’invité est obligatoire.',
  INVITE_PHONE_REQUIRED: 'Le téléphone de l’invité est obligatoire.',
  INVITE_DELEGATION_REQUIRED: 'Sélectionnez la délégation de l’invité.',
  INVITE_HAS_ACTIVITY: 'Cet invité ne peut pas être supprimé car une réservation lui est affectée.',
  EVENEMENT_NAME_REQUIRED: 'Le nom de l’événement est obligatoire.',
  RESERVATION_PERIOD_REQUIRED: 'La période de réservation est obligatoire.',
  RESERVATION_ARRIVAL_DATE_REQUIRED: 'La date d’arrivée est obligatoire.',
  RESERVATION_DEPARTURE_DATE_REQUIRED: 'La date de sortie est obligatoire.',
  RESERVATION_EVENT_REQUIRED: 'Sélectionnez un événement.',
  RESERVATION_GUESTS_REQUIRED: 'Sélectionnez au moins un invité.',
  RESERVATION_GUEST_FIRST_NAME_REQUIRED: 'Le prénom de l’invité est obligatoire.',
  RESERVATION_GUEST_LAST_NAME_REQUIRED: 'Le nom de l’invité est obligatoire.',
  RESERVATION_GUEST_PHONE_REQUIRED: 'Le téléphone de l’invité est obligatoire.',
  RESERVATION_GUEST_ROOM_REQUIRED: 'Affectez une chambre à chaque invité.',
  RESERVATION_ROOM_CAPACITY_EXCEEDED:
    'La capacité disponible de la chambre est insuffisante pour cette période.',
};

const fieldLabels: Record<string, string> = {
  adresse: 'Adresse',
  chambre: 'Chambre',
  delegation: 'Délégation',
  evenement: 'Événement',
  invite: 'Invité',
  libelle: 'Nom',
  nom: 'Nom',
  nombre: 'Effectif',
  nombrePlace: 'Nombre de places',
  pavillon: 'Pavillon',
  period: 'Période',
  prenom: 'Prénom',
  residence: 'Résidence',
  responsable: 'Responsable',
  telephone: 'Téléphone',
};

interface ApiValidationError {
  field?: string;
  code?: string;
}

interface ApiErrorPayload {
  code?: string;
  message?: string;
  validationErrors?: ApiValidationError[];
}

export function apiErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'Une erreur inattendue est survenue.';
  }

  const payload = error.error as ApiErrorPayload | null;
  const validationMessages = (payload?.validationErrors ?? [])
    .map((item) => {
      if (item.code && messages[item.code]) return messages[item.code];
      const rootField = item.field?.split('.')[0] ?? '';
      const label = fieldLabels[rootField] ?? 'Information';
      return `Le champ « ${label} » contient une valeur invalide.`;
    })
    .filter((message, index, all) => all.indexOf(message) === index);

  if (validationMessages.length) {
    return validationMessages.join(' • ');
  }

  const code = payload?.code;

  if (code && messages[code]) {
    return messages[code];
  }
  if (error.status === 0) {
    return 'Impossible de joindre le serveur Laravel. Vérifiez qu’il fonctionne sur le port 8081.';
  }
  if (error.status === 401) {
    return 'Votre session n’est plus valide.';
  }
  if (error.status === 403) {
    return 'Vous n’avez pas l’autorisation d’effectuer cette action.';
  }
  if (error.status === 404) {
    return 'L’élément demandé est introuvable. Il a peut-être déjà été supprimé.';
  }
  if (error.status === 409) {
    return 'Cette action est impossible car l’élément est déjà utilisé.';
  }
  if (error.status === 400 || error.status === 422) {
    return 'Certaines informations sont invalides. Vérifiez les champs du formulaire.';
  }
  if (error.status >= 500) {
    return 'Le serveur a rencontré une erreur. Réessayez dans quelques instants.';
  }

  const readableServerMessage =
    payload?.message && !/^[A-Z][A-Z0-9_]+$/.test(payload.message) ? payload.message : null;
  return readableServerMessage || 'Le serveur n’a pas pu traiter la demande. Réessayez.';
}

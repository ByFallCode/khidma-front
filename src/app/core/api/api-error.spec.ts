import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error';

describe('apiErrorMessage', () => {
  it('translates a Laravel business conflict', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { code: 'INVITE_HAS_ACTIVITY', message: 'INVITE_HAS_ACTIVITY' },
    });

    expect(apiErrorMessage(error)).toContain('réservation');
  });

  it('combines all Laravel validation errors into an explicit message', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        code: 'VALIDATION_INVALID_ENTITY',
        validationErrors: [
          { field: 'prenom', code: 'INVITE_FIRST_NAME_REQUIRED' },
          { field: 'telephone', code: 'INVITE_PHONE_REQUIRED' },
        ],
      },
    });

    expect(apiErrorMessage(error)).toBe(
      'Le prénom de l’invité est obligatoire. • Le téléphone de l’invité est obligatoire.',
    );
  });

  it('does not expose an unknown technical validation code', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        validationErrors: [{ field: 'dateDebut', code: 'UNKNOWN_TECHNICAL_CODE' }],
      },
    });

    expect(apiErrorMessage(error)).toBe('Le champ « Information » contient une valeur invalide.');
  });
});

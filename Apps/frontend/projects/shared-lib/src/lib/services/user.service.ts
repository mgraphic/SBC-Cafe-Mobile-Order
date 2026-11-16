import { inject, Injectable, signal } from '@angular/core';
import { JwtUserPayload, TokenUser } from 'sbc-cafe-shared-module';
import { AuthService } from '../../../../cafe-admin/src/app/shared/services/auth.service';

@Injectable({
  providedIn: 'root',
})
export class UserService extends TokenUser {
  private readonly _isLoggedInSignal = signal<boolean>(false);
  private currentUser: JwtUserPayload;

  public readonly isLoggedInSignal = this._isLoggedInSignal.asReadonly();

  public constructor(readonly authService: AuthService) {
    const initialUser = authService.getUser() || ({} as JwtUserPayload);
    super(initialUser);
    this.currentUser = initialUser;

    this.authService.isLoggedIn$.subscribe((isLoggedIn) => {
      this._isLoggedInSignal.set(isLoggedIn);
      // Update the current user when login state changes
      this.currentUser = authService.getUser() || ({} as JwtUserPayload);
    });
  }

  public isLoggedIn(): boolean {
    return this._isLoggedInSignal();
  }

  override hasRole(role: string): boolean {
    return new TokenUser(this.currentUser).hasRole(
      role as Parameters<TokenUser['hasRole']>[0],
    );
  }

  override hasPermission(permission: unknown): boolean {
    return new TokenUser(this.currentUser).hasPermission(
      permission as Parameters<TokenUser['hasPermission']>[0],
    );
  }

  override getUserData(): JwtUserPayload {
    return this.currentUser;
  }

  override getUserName(): string {
    return new TokenUser(this.currentUser).getUserName();
  }

  override getUserId(): string {
    return new TokenUser(this.currentUser).getUserId();
  }
}

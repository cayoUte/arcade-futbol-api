import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { MaxByteLength } from './max-byte-length.validator';

function trimAndLowercase(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class LoginDto {
  @Transform(({ value }) => trimAndLowercase(value))
  @IsEmail()
  @MaxLength(254)
  email!: string;

  // En login no se exige la politica de fortaleza del registro: una
  // credencial incorrecta debe responder 401, no 400. Solo se limita el
  // tamanio a 72 bytes, el limite de bcrypt.
  @IsString()
  @IsNotEmpty()
  @MaxByteLength(72)
  password!: string;
}

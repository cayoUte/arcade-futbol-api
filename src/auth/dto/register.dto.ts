import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MaxByteLength } from './max-byte-length.validator';

function trimAndLowercase(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class RegisterDto {
  @Transform(({ value }) => trimAndLowercase(value))
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(1, 30)
  username!: string;

  @IsString()
  @MinLength(8)
  @MaxByteLength(72)
  @Matches(/\p{L}/u, {
    message: 'password debe contener al menos una letra',
  })
  @Matches(/[0-9]/, {
    message: 'password debe contener al menos un numero',
  })
  password!: string;
}

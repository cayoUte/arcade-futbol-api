import { registerDecorator } from 'class-validator';
import type { ValidationArguments, ValidationOptions } from 'class-validator';

/**
 * Exige que el valor sea una cadena cuyo tamanio en bytes UTF-8 no supere
 * `maxBytes`. `MaxLength` de class-validator cuenta caracteres, no bytes, y
 * el limite de bcrypt es de 72 bytes.
 */
export function MaxByteLength(maxBytes: number, options?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'maxByteLength',
      target: object.constructor,
      propertyName,
      constraints: [maxBytes],
      options,
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          const [max] = args.constraints as [number];
          return (
            typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max
          );
        },
        defaultMessage(args: ValidationArguments): string {
          const [max] = args.constraints as [number];
          return `${args.property} supera el limite de ${max} bytes`;
        },
      },
    });
  };
}

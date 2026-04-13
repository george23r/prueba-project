import { IsEnum, IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCheckoutSessionDto {
  @ApiProperty({ example: 'PRO' })
  @IsEnum(['PRO', 'BUSINESS'])
  @IsNotEmpty()
  plan: string;

  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}

export class CreatePortalSessionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  returnUrl: string;
}

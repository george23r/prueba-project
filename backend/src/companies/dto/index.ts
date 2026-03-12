import { IsString, IsEnum, IsOptional, IsNotEmpty } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Industry, CompanySize } from '@prisma/client';

// Mapping from frontend Spanish values to backend enums
const industryMap: Record<string, Industry> = {
  'Tecnología': Industry.TECHNOLOGY,
  'Comercio': Industry.RETAIL,
  'Servicios': Industry.SERVICES,
  'Manufactura': Industry.MANUFACTURING,
  'Salud': Industry.HEALTHCARE,
  'Educación': Industry.EDUCATION,
  'Finanzas': Industry.REAL_ESTATE, // Closest match
  'Otro': Industry.OTHER,
};

const sizeMap: Record<string, CompanySize> = {
  '1-10': CompanySize.MICRO,
  '11-50': CompanySize.SMALL,
  '51-200': CompanySize.MEDIUM,
  '201-500': CompanySize.LARGE,
  '500+': CompanySize.LARGE,
};

export class CreateCompanyDto {
  @ApiProperty({ example: 'My Business' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Tecnología', enum: ['Tecnología', 'Comercio', 'Servicios', 'Manufactura', 'Salud', 'Educación', 'Finanzas', 'Otro'] })
  @IsString()
  @IsNotEmpty()
  industry: string;

  @ApiProperty({ example: '1-10', enum: ['1-10', '11-50', '51-200', '201-500', '500+'] })
  @IsString()
  @IsNotEmpty()
  size: string;

  @ApiPropertyOptional({ example: 'USD' })
  @IsString()
  @IsOptional()
  currency?: string;

  @ApiProperty({ example: 'Estados Unidos' })
  @IsString()
  country: string;

  // Transform to enum values before validation
  get industryEnum(): Industry {
    return industryMap[this.industry] || Industry.OTHER;
  }

  get sizeEnum(): CompanySize {
    return sizeMap[this.size] || CompanySize.MICRO;
  }
}

export class UpdateCompanyDto {
  @ApiPropertyOptional({ example: 'My Business' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ enum: Industry })
  @IsEnum(Industry)
  @IsOptional()
  industry?: Industry;

  @ApiPropertyOptional({ enum: CompanySize })
  @IsEnum(CompanySize)
  @IsOptional()
  size?: CompanySize;

  @ApiPropertyOptional({ example: 'USD' })
  @IsString()
  @IsOptional()
  currency?: string;

  @ApiPropertyOptional({ example: 'United States' })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiPropertyOptional({ example: 85.5 })
  @IsOptional()
  businessHealthScore?: number;
}


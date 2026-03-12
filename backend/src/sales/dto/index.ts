import { IsString, IsNumber, IsEnum, IsOptional, IsDateString, Min, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { SaleChannel } from '@prisma/client';

// DTO para cada item de la venta
export class SaleItemDto {
  @ApiProperty({ example: 'prod_123' })
  @IsString()
  productId: string;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 29.99 })
  @IsNumber()
  @Min(0)
  unitPrice: number;
}

// DTO original para un solo producto (mantenemos compatibilidad)
export class CreateSaleDto {
  @ApiProperty({ example: 'prod_123' })
  @IsString()
  @IsOptional()
  productId?: string;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(1)
  @IsOptional()
  quantity?: number;

  @ApiProperty({ example: 29.99 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  unitPrice?: number;

  @ApiProperty({ enum: SaleChannel, example: 'ONLINE' })
  @IsEnum(SaleChannel)
  @IsOptional()
  channel?: SaleChannel;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsOptional()
  customerName?: string;

  @ApiProperty({ example: 'Special discount applied' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty({ example: '2024-01-15' })
  @IsDateString()
  date: string;

  // Campo para ventas con múltiples productos (aceptado en el mismo DTO)
  @ApiProperty({ type: [SaleItemDto], required: false, example: [
    { productId: 'prod_123', quantity: 2, unitPrice: 29.99 },
    { productId: 'prod_456', quantity: 1, unitPrice: 49.99 }
  ]})
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  @IsOptional()
  items?: SaleItemDto[];
}

// Nuevo DTO para ventas con múltiples productos
export class CreateSaleWithItemsDto {
  @ApiProperty({ type: [SaleItemDto], example: [
    { productId: 'prod_123', quantity: 2, unitPrice: 29.99 },
    { productId: 'prod_456', quantity: 1, unitPrice: 49.99 }
  ]})
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items: SaleItemDto[];

  @ApiProperty({ enum: SaleChannel, example: 'ONLINE' })
  @IsEnum(SaleChannel)
  @IsOptional()
  channel?: SaleChannel;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsOptional()
  customerName?: string;

  @ApiProperty({ example: 'Special discount applied' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty({ example: '2024-01-15' })
  @IsDateString()
  date: string;
}

export class UpdateSaleDto {
  @ApiProperty()
  @IsString()
  @IsOptional()
  productId?: string;

  @ApiProperty()
  @IsNumber()
  @Min(1)
  @IsOptional()
  quantity?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @IsOptional()
  unitPrice?: number;

  @ApiProperty({ enum: SaleChannel })
  @IsEnum(SaleChannel)
  @IsOptional()
  channel?: SaleChannel;

  @ApiProperty()
  @IsString()
  @IsOptional()
  customerName?: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty()
  @IsDateString()
  @IsOptional()
  date?: string;
}

export class SaleFiltersDto {
  @ApiProperty()
  @IsDateString()
  @IsOptional()
  startDate?: string;

  @ApiProperty()
  @IsDateString()
  @IsOptional()
  endDate?: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  productId?: string;

  @ApiProperty({ enum: SaleChannel })
  @IsEnum(SaleChannel)
  @IsOptional()
  channel?: SaleChannel;

  @ApiProperty()
  @IsNumber()
  @IsOptional()
  limit?: number;

  @ApiProperty()
  @IsNumber()
  @IsOptional()
  offset?: number;
}


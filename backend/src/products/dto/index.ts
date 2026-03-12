import { IsString, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateProductDto {
  @ApiProperty({ example: 'Product Name' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'SKU-001' })
  @IsString()
  @IsOptional()
  sku?: string;

  @ApiProperty({ example: '1234567890123' })
  @IsString()
  @IsOptional()
  barcode?: string;

  @ApiProperty({ example: 'Electronics' })
  @IsString()
  @IsOptional()
  category?: string;

  @ApiProperty({ example: 15.50 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  costPrice?: number;

  @ApiProperty({ example: 29.99 })
  @IsNumber()
  @Min(0)
  sellingPrice: number;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  currentStock?: number;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  minStock?: number;

  @ApiProperty({ example: 500 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  maxStock?: number;
}

export class UpdateProductDto {
  @ApiProperty()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  sku?: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  barcode?: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  category?: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @IsOptional()
  costPrice?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @IsOptional()
  sellingPrice?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @IsOptional()
  currentStock?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @IsOptional()
  minStock?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @IsOptional()
  maxStock?: number;
}


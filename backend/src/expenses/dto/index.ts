import { IsString, IsNumber, IsEnum, IsOptional, IsBoolean, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ExpenseCategory, RecurringPeriod } from '@prisma/client';

export class CreateExpenseDto {
  @ApiProperty({ enum: ExpenseCategory, example: 'RENT' })
  @IsEnum(ExpenseCategory)
  category: ExpenseCategory;

  @ApiProperty({ example: 'Monthly office rent' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 1500.00 })
  @IsNumber()
  amount: number;

  @ApiProperty({ example: true })
  @IsBoolean()
  @IsOptional()
  isRecurring?: boolean;

  @ApiProperty({ enum: RecurringPeriod, example: 'MONTHLY' })
  @IsEnum(RecurringPeriod)
  @IsOptional()
  recurringPeriod?: RecurringPeriod;

  @ApiProperty({ example: '2024-01-15' })
  @IsDateString()
  date: string;
}

export class UpdateExpenseDto {
  @ApiProperty({ enum: ExpenseCategory })
  @IsEnum(ExpenseCategory)
  @IsOptional()
  category?: ExpenseCategory;

  @ApiProperty()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty()
  @IsNumber()
  @IsOptional()
  amount?: number;

  @ApiProperty()
  @IsBoolean()
  @IsOptional()
  isRecurring?: boolean;

  @ApiProperty({ enum: RecurringPeriod })
  @IsEnum(RecurringPeriod)
  @IsOptional()
  recurringPeriod?: RecurringPeriod;

  @ApiProperty()
  @IsDateString()
  @IsOptional()
  date?: string;
}

export class ExpenseFiltersDto {
  @ApiProperty()
  @IsDateString()
  @IsOptional()
  startDate?: string;

  @ApiProperty()
  @IsDateString()
  @IsOptional()
  endDate?: string;

  @ApiProperty({ enum: ExpenseCategory })
  @IsEnum(ExpenseCategory)
  @IsOptional()
  category?: ExpenseCategory;

  @ApiProperty()
  @IsNumber()
  @IsOptional()
  limit?: number;

  @ApiProperty()
  @IsNumber()
  @IsOptional()
  offset?: number;
}


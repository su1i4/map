import { Controller, Get, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TariffsService } from './tariffs.service';
import { Tariff } from './tarrif.entity';
import { CreateTariffDto } from './dto/create-tariff.do';

@ApiTags('tariffs')
@Controller('tariffs')
export class TariffsController {
  constructor(private service: TariffsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all tariffs' })
  @ApiOkResponse({ type: [Tariff] })
  getAll(): Promise<Tariff[]> {
    return this.service.findAll();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new tariff' })
  @ApiCreatedResponse({ type: Tariff })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(@Body() body: CreateTariffDto) {
    return this.service.create(body);
  }
}
import { Controller, Get, Post, Body, Param, Patch, Delete, HttpCode, HttpStatus } from '@nestjs/common'
import { DriversService } from './drivers.service'
import { CreateDriverDto, UpdateDriverDto } from './dto/create-driver.dto'
import { ApiTags, ApiOperation, ApiOkResponse, ApiCreatedResponse, ApiResponse } from '@nestjs/swagger'
import { Driver } from './driver.entity'

@ApiTags('drivers')
@Controller('drivers')
export class DriversController {
  constructor(private driversService: DriversService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create new driver' })
  @ApiCreatedResponse({ type: Driver })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(@Body() body: CreateDriverDto) {
    return this.driversService.create(body)
  }

  @Get()
  @ApiOperation({ summary: 'Get all drivers' })
  @ApiOkResponse({ type: [Driver] })
  findAll() {
    return this.driversService.findAll()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get driver by ID' })
  @ApiOkResponse({ type: Driver })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  findOne(@Param('id') id: string) {
    return this.driversService.findOne(+id)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update driver by ID' })
  @ApiOkResponse({ type: Driver })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  update(@Param('id') id: string, @Body() body: UpdateDriverDto) {
    return this.driversService.update(+id, body)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete driver by ID' })
  @ApiResponse({ status: 200, description: 'Driver deleted' })
  remove(@Param('id') id: string) {
    return this.driversService.remove(+id)
  }
}
// passengers.controller.ts
import { Controller, Get, Post, Body, Param, Patch, Delete } from '@nestjs/common'
import { PassengersService } from './passengers.service'
import { CreatePassengerDto } from './dto/create-passenger.dto'
import { ApiTags, ApiOperation } from '@nestjs/swagger'

@ApiTags('passengers')
@Controller('passengers')
export class PassengersController {
  constructor(private passengersService: PassengersService) {}

  @Post()
  @ApiOperation({ summary: 'Create passenger' })
  create(@Body() body: CreatePassengerDto) {
    return this.passengersService.create(body)
  }

  @Get()
  @ApiOperation({ summary: 'Get all passengers' })
  findAll() {
    return this.passengersService.findAll()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get passenger by ID' })
  findOne(@Param('id') id: string) {
    return this.passengersService.findOne(+id)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update passenger by ID' })
  update(@Param('id') id: string, @Body() body: Partial<CreatePassengerDto>) {
    return this.passengersService.update(+id, body)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete passenger by ID' })
  remove(@Param('id') id: string) {
    return this.passengersService.remove(+id)
  }
}
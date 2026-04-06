import { Controller, Get, Post, Body, Param, Patch } from '@nestjs/common';
import { RidesService } from './rides.service';
import { ApiOperation } from '@nestjs/swagger';
import { CreateRideDto } from './create-ride.dto';

@Controller('rides')
export class RidesController {
  constructor(private service: RidesService) {}

  @Get()
  getAll() {
    return this.service.findAll();
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.service.findOne(+id);
  }

  @Post()
  @ApiOperation({ summary: 'Create new ride' })
  create(@Body() body: CreateRideDto) {
    return this.service.create(body);
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'Complete ride by ID' })
  complete(@Param('id') id: string) {
    return this.service.completeRide(+id);
  }
}
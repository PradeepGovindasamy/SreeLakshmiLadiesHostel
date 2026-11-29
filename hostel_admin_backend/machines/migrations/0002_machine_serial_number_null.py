from django.db import migrations, models


def empty_serials_to_null(apps, schema_editor):
    Machine = apps.get_model('machines', 'Machine')
    Machine.objects.filter(serial_number='').update(serial_number=None)


class Migration(migrations.Migration):

    dependencies = [
        ('machines', '0001_initial'),
    ]

    operations = [
        migrations.AlterField(
            model_name='machine',
            name='serial_number',
            field=models.CharField(blank=True, max_length=100, null=True, unique=True),
        ),
        migrations.RunPython(empty_serials_to_null, migrations.RunPython.noop),
    ]
